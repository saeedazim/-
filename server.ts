import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

const app = express();
const PORT = 3000;

app.use(express.json());

// Helper to sanitize & extract Persian/English numbers with spoken dialect & word numbers support
function parsePersianAmount(text: string): number {
  let clean = text
    .replace(/[۰0]/g, '0')
    .replace(/[۱1]/g, '1')
    .replace(/[۲2]/g, '2')
    .replace(/[۳3]/g, '3')
    .replace(/[۴4]/g, '4')
    .replace(/[۵5]/g, '5')
    .replace(/[۶6]/g, '6')
    .replace(/[۷7]/g, '7')
    .replace(/[۸8]/g, '8')
    .replace(/[۹9]/g, '9');

  // Spoken fraction expressions: e.g. "دو و نیم میلیون" -> 2.5 million, "پنج و نیم هزار" -> 5.5 thousand
  const fractionalMillion = clean.match(/(\d+)\s*و\s*نیم\s*(میلیون|ملیون|ملیون تومن|میلیون تومان|M|m)/i);
  if (fractionalMillion) {
    const base = parseInt(fractionalMillion[1], 10);
    return Math.round((base + 0.5) * 1000000);
  }

  const fractionalThousand = clean.match(/(\d+)\s*و\s*نیم\s*(هزار|کی|k|K)/i);
  if (fractionalThousand) {
    const base = parseInt(fractionalThousand[1], 10);
    return Math.round((base + 0.5) * 1000);
  }

  // Million check: e.g., "2 میلیون", "2.5M", "2M", "دو ملیون"
  const millionMatch = clean.match(/(\d+(?:\.\d+)?)\s*(میلیون|ملیون|M|m)/i);
  if (millionMatch) {
    return Math.round(parseFloat(millionMatch[1]) * 1000000);
  }

  // Thousand check: e.g., "50 هزار", "50k", "50K", "پنجاه هزار"
  const thousandMatch = clean.match(/(\d+(?:\.\d+)?)\s*(هزار|کی|k|K)/i);
  if (thousandMatch) {
    return Math.round(parseFloat(thousandMatch[1]) * 1000);
  }

  // Spoken Persian Word Numbers fallback dictionary
  const spokenWordsMap: { [key: string]: number } = {
    'نیم میلیون': 500000,
    'یک میلیون': 1000000,
    'یه میلیون': 1000000,
    'دو میلیون': 2000000,
    'سه میلیون': 3000000,
    'چهار میلیون': 4000000,
    'پنج میلیون': 5000000,
    'ده میلیون': 10000000,
    'صد هزار': 100000,
    'دویست هزار': 200000,
    'سیصد هزار': 300000,
    'چهارصد هزار': 400000,
    'پانصد هزار': 500000,
    'پنجاه هزار': 50000,
    'بیست هزار': 20000,
    'سی هزار': 30000,
    'چهل هزار': 40000,
    'ده هزار': 10000
  };

  for (const [phrase, val] of Object.entries(spokenWordsMap)) {
    if (text.includes(phrase)) {
      return val;
    }
  }

  // Raw digits
  const numMatches = clean.replace(/,/g, '').match(/\d+/g);
  if (numMatches && numMatches.length > 0) {
    const val = parseInt(numMatches.join(''), 10);
    return isNaN(val) ? 0 : val;
  }

  return 0;
}

const DEFAULT_MARKET_RATES = {
  usd: 88500,
  gold18k: 5350000,
  sekkeEmami: 57500000,
  tether: 88700,
  btc: 5900000000
};

function localRuleBasedParser(userMsg: string, stats?: any, recentTransactions?: any[], history?: any[]) {
  const msg = userMsg.toLowerCase().trim();
  let amount = parsePersianAmount(msg);

  const hasExplicitTomanDenomination = msg.includes('تومان') || msg.includes('تمن') || msg.includes('تومن') || msg.includes('میلیون') || msg.includes('ملیون') || msg.includes('هزار');

  // Check if current message is specifying per-unit asset purchase (e.g., "1000 تتر هر کدام 186 هزار تومان" or "1000 تا تتر هر ترم 186000 تومان")
  const singleTurnMatch = msg.match(/(\d[\d\s\.,]*)\s*(تتر|طلا|دلار|سکه|usdt|واحد|گرم|عدد|تا)?\s*(?:هر|هر کدام|هر کدوم|هر ترم|هر دانه|هر دانه‌ای|گرمی|تایی|عددی|واحدی|هر تتر|هر دلار|هر سکه|هر گرم)\s*(\d[\d\s\.,]*\s*(?:میلیون|ملیون|هزار|تومان|تمن|تومن|k|m)?)/i);
  if (singleTurnMatch) {
    const qty = parsePersianAmount(singleTurnMatch[1]);
    const uPrice = parsePersianAmount(singleTurnMatch[3]);
    if (qty > 0 && uPrice > 0) {
      const assetName = singleTurnMatch[2] || (msg.includes('طلا') ? 'طلا' : msg.includes('سکه') ? 'سکه' : 'تتر');
      const totalAmount = qty * uPrice;
      let category = 'کریپتو و ارز دیجیتال';
      if (assetName.includes('طلا') || assetName.includes('سکه')) category = 'طلا و سکه';

      return {
        intent: 'add_transaction',
        transaction: {
          type: 'expense',
          amount: totalAmount,
          category,
          date: new Date().toISOString().split('T')[0],
          description: `خرید ${qty.toLocaleString('fa-IR')} ${assetName} (هر کدام ${uPrice.toLocaleString('fa-IR')} تومان)`
        },
        reply: `مبلغ **${totalAmount.toLocaleString('fa-IR')} تومان** بابت خرید **${qty.toLocaleString('fa-IR')} ${assetName}** (هر کدام ${uPrice.toLocaleString('fa-IR')} تومان) به عنوان هزینه ثبت شد! ✅`
      };
    }
  }

  // Multi-turn check: check if the previous assistant message in history asked for unit price of an asset
  let prevAskQuantity = 0;
  let prevAssetName = 'تتر';

  if (Array.isArray(history) && history.length > 0) {
    const lastAssistantMsg = [...history].reverse().find(
      (m: any) => m.role === 'model' || m.role === 'assistant' || (m.sender && m.sender === 'assistant')
    );

    const lastMsgText = lastAssistantMsg
      ? (typeof lastAssistantMsg.text === 'string'
          ? lastAssistantMsg.text
          : (lastAssistantMsg.parts && lastAssistantMsg.parts[0] ? lastAssistantMsg.parts[0].text : ''))
      : '';

    if (
      lastMsgText.includes('به چه قیمتی') ||
      lastMsgText.includes('چند تومان) خریدید') ||
      lastMsgText.includes('دقیق براتون ثبت کنم')
    ) {
      // Extract quantity from assistant message (e.g. "۱,۰۰۰ تتر را هر کدام به چه قیمتی")
      const qtyMatch = lastMsgText.match(/(\d[\d\s\.,]*)\s*(تتر|طلا|دلار|سکه|usdt|واحد|گرم|عدد|تا)/i);
      if (qtyMatch) {
        prevAskQuantity = parsePersianAmount(qtyMatch[1]);
        prevAssetName = qtyMatch[2] || 'تتر';
      } else {
        const numMatch = lastMsgText.match(/(\d[\d\.,]*)/);
        if (numMatch) {
          prevAskQuantity = parsePersianAmount(numMatch[1]);
        }
      }

      // If quantity still not found in assistant message, check the preceding user message
      if (prevAskQuantity === 0) {
        const lastUserMsg = [...history].reverse().find(
          (m: any) => m.role === 'user' || (m.sender && m.sender === 'user')
        );
        const userText = lastUserMsg ? (lastUserMsg.text || (lastUserMsg.parts && lastUserMsg.parts[0]?.text)) : '';
        if (userText) {
          const uMatch = userText.match(/(\d[\d\s\.,]*)\s*(تتر|طلا|دلار|سکه|usdt|واحد|گرم|عدد|تا)?/i);
          if (uMatch) {
            prevAskQuantity = parsePersianAmount(uMatch[1]);
            if (uMatch[2]) prevAssetName = uMatch[2];
          }
        }
      }
    }
  }

  if (prevAskQuantity > 0 && amount > 0) {
    const isTotalExplicit = msg.includes('کلاً') || msg.includes('کلا') || msg.includes('جمعاً') || msg.includes('روی هم');
    const totalAmount = isTotalExplicit ? amount : (prevAskQuantity * amount);
    const unitPrice = isTotalExplicit ? Math.round(amount / prevAskQuantity) : amount;

    let category = 'کریپتو و ارز دیجیتال';
    if (prevAssetName.includes('طلا') || prevAssetName.includes('سکه')) category = 'طلا و سکه';

    const formattedTotal = totalAmount.toLocaleString('fa-IR');
    const formattedUnit = unitPrice.toLocaleString('fa-IR');
    const formattedQty = prevAskQuantity.toLocaleString('fa-IR');

    return {
      intent: 'add_transaction',
      transaction: {
        type: 'expense',
        amount: totalAmount,
        category,
        date: new Date().toISOString().split('T')[0],
        description: `خرید ${formattedQty} ${prevAssetName} (هر کدام ${formattedUnit} تومان)`
      },
      reply: `مبلغ **${formattedTotal} تومان** بابت خرید **${formattedQty} ${prevAssetName}** (هر کدام ${formattedUnit} تومان) به عنوان هزینه ثبت شد! ✅`
    };
  }

  // If user mentions buying an asset (Tether, Gold, Dollar, Coin) without Toman price, ask them for the price
  const isAssetPurchase = (msg.includes('تتر') || msg.includes('usdt') || msg.includes('طلا') || msg.includes('دلار') || msg.includes('سکه')) &&
                          (msg.includes('خريد') || msg.includes('خریدم') || msg.includes('خرید'));

  if (isAssetPurchase && !hasExplicitTomanDenomination) {
    const qtyMatch = msg.match(/(\d+(?:\.\d+)?)/);
    const qty = qtyMatch ? qtyMatch[1] : '';
    let assetName = 'دارایی';
    if (msg.includes('تتر') || msg.includes('usdt')) assetName = 'تتر';
    else if (msg.includes('طلا')) assetName = 'طلا';
    else if (msg.includes('دلار')) assetName = 'دلار';
    else if (msg.includes('سکه')) assetName = 'سکه';

    return {
      intent: 'general_chat',
      reply: `مبارکه! ${qty ? qty + ' ' : ''}${assetName} را هر کدام به چه قیمتی (یا کلاً چند تومان) خریدید تا دقیق براتون ثبت کنم؟ 💰`
    };
  }

  // Check delete keywords (including dialects: ور دار, دیلیتش کو, پاکش کن, حذفش کن)
  if (
    msg.includes('حذف') || msg.includes('پاک') || msg.includes('دیلیت') ||
    msg.includes('حذفش') || msg.includes('delete') || msg.includes('ور دار') ||
    msg.includes('بردار') || msg.includes('از بین ببر')
  ) {
    let targetTxId: string | null = null;
    let desc = 'تراکنش';

    if (Array.isArray(recentTransactions) && recentTransactions.length > 0) {
      if (msg.includes('آخر') || msg.includes('اخیر') || msg.includes('last') || msg.includes('آخری') || msg.includes('آخرینه')) {
        targetTxId = recentTransactions[0].id;
        desc = recentTransactions[0].description || recentTransactions[0].category || 'تراکنش اخیر';
      } else {
        const match = recentTransactions.find((t: any) =>
          (t.category && msg.includes(t.category.toLowerCase())) ||
          (t.description && msg.includes(t.description.toLowerCase())) ||
          (t.amount && amount > 0 && t.amount === amount)
        );
        if (match) {
          targetTxId = match.id;
          desc = match.description || match.category;
        } else {
          targetTxId = recentTransactions[0].id;
          desc = recentTransactions[0].description || 'تراکنش اخیر';
        }
      }
    }

    return {
      intent: 'delete_transaction',
      targetTxId,
      reply: targetTxId
        ? `تراکنش «${desc}» با موفقیت حذف گردید. 🗑️`
        : `تراکنشی برای حذف یافت نشد.`
    };
  }

  // Check edit keywords (including dialects: عوضش کن, بکنش, اصلاحش کو, تغییرش بده)
  if (
    msg.includes('ویرایش') || msg.includes('تغییر') || msg.includes('اصلاح') ||
    msg.includes('بکن') || msg.includes('عوض') || msg.includes('تغییرش') || msg.includes('درستش کن')
  ) {
    let targetTxId: string | null = null;
    let desc = 'تراکنش';

    if (Array.isArray(recentTransactions) && recentTransactions.length > 0) {
      const match = recentTransactions.find((t: any) =>
        (t.category && msg.includes(t.category.toLowerCase())) ||
        (t.description && msg.includes(t.description.toLowerCase()))
      );
      targetTxId = match ? match.id : recentTransactions[0].id;
      desc = match ? (match.description || match.category) : recentTransactions[0].description;
    }

    return {
      intent: 'edit_transaction',
      targetTxId,
      updatedFields: {
        amount: amount > 0 ? amount : undefined,
        description: userMsg.trim()
      },
      reply: targetTxId && amount > 0
        ? `تراکنش «${desc}» ویرایش گردید و مبلغ جدید به **${amount.toLocaleString('fa-IR')} تومان** تغییر یافت. ✏️`
        : `تراکنش ویرایش گردید و اطلاعات جدید ثبت شد. ✏️`
    };
  }

  // Check queries
  if (msg.includes('موجودی') || msg.includes('balance') || msg.includes('چقدر دارم')) {
    const bal = stats?.balance ?? 0;
    const formatted = bal.toLocaleString('fa-IR');
    return {
      intent: 'query_summary',
      reply: `موجودی فعلی شما برابر با **${formatted} تومان** است. 💰`
    };
  }

  if (msg.includes('بدهی') || msg.includes('طلب') || msg.includes('debts') || msg.includes('credits')) {
    return {
      intent: 'query_debts',
      reply: `در حال نمایش فهرست بدهی‌ها و طلبکاری‌های شما... 👥`
    };
  }

  if (msg.includes('چقدر خرج') || msg.includes('هزینه') || msg.includes('how much did i spend')) {
    const exp = stats?.totalExpense ?? 0;
    const formatted = exp.toLocaleString('fa-IR');
    return {
      intent: 'query_expenses',
      reply: `مجموع هزینه‌های ثبت شده شما **${formatted} تومان** می‌باشد. 📊`
    };
  }

  // Detect Person
  let person: string | undefined = undefined;
  const personMatch = msg.match(/(?:از|به|با)\s+([آ-یa-zA-Z]+)/);
  if (personMatch) {
    person = personMatch[1].trim();
  }

  // Detect Type & Category
  let type: 'expense' | 'income' | 'lend' | 'borrow' | 'settlement' = 'expense';
  let category = 'سایر';

  if (msg.includes('حقوق') || msg.includes('واریز') || msg.includes('income') || msg.includes('درآمد')) {
    type = 'income';
    category = 'حقوق و درآمد';
  } else if (msg.includes('قرض گرفتم') || msg.includes('قرض از') || msg.includes('borrowed')) {
    type = 'borrow';
    category = 'بدهی و دریافت وام';
  } else if (msg.includes('قرض دادم') || msg.includes('دادم به') || msg.includes('امانت دادم') || msg.includes('lent')) {
    type = 'lend';
    category = 'طلب و امانت';
  } else if (msg.includes('تسویه') || msg.includes('برگرداندم') || msg.includes('settled') || msg.includes('پس دادم')) {
    type = 'settlement';
    category = 'تسویه حساب';
  } else if (msg.includes('طلا') || msg.includes('سکه') || msg.includes('مظنه') || msg.includes('گرم طلا')) {
    type = 'expense';
    category = 'طلا و سکه';
  } else if (msg.includes('تتر') || msg.includes('کریپتو') || msg.includes('بیت کوین') || msg.includes('اتریوم') || msg.includes('ارز دیجیتال')) {
    type = 'expense';
    category = 'کریپتو و ارز دیجیتال';
  } else if (msg.includes('سهام') || msg.includes('بورس') || msg.includes('صندوق')) {
    type = 'expense';
    category = 'سهام و بورس';
  } else if (msg.includes('سرمایه') || msg.includes('ملک') || msg.includes('زمین')) {
    type = 'expense';
    category = 'سرمایه‌گذاری';
  } else if (msg.includes('غذا') || msg.includes('ناهار') || msg.includes('شام') || msg.includes('رستوران') || msg.includes('lunch') || msg.includes('dinner')) {
    type = 'expense';
    category = 'غذا و خوراکی';
  } else if (msg.includes('تاکسی') || msg.includes('اسنپ') || msg.includes('بنزین') || msg.includes('کرایه')) {
    type = 'expense';
    category = 'حمل و نقل';
  } else if (msg.includes('خرید') || msg.includes('لباس') || msg.includes('سوپرمارکت')) {
    type = 'expense';
    category = 'خرید و مایحتاج';
  }

  // Detect Date
  let dateStr = new Date().toISOString().split('T')[0];
  if (msg.includes('دیروز') || msg.includes('yesterday')) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    dateStr = yesterday.toISOString().split('T')[0];
  }

  if (amount > 0) {
    const formattedAmount = amount.toLocaleString('fa-IR');
    const typeLabel =
      type === 'expense' ? 'هزینه' :
      type === 'income' ? 'درآمد' :
      type === 'lend' ? 'طلبکاری (وام داده شده)' :
      type === 'borrow' ? 'بدهی (وام گرفته شده)' : 'تسویه حساب';

    const personText = person ? ` (طرف حساب: ${person})` : '';

    return {
      intent: 'add_transaction',
      transaction: {
        type,
        amount,
        category,
        person,
        date: dateStr,
        description: userMsg.trim()
      },
      reply: `مبلغ **${formattedAmount} تومان** به عنوان **${typeLabel}** ثبت شد! ${personText} ✅`
    };
  }

  return {
    intent: 'general_chat',
    reply: `متوجه شدم! برای ثبت تراکنش، مقدار و عنوان رو بنویسید؛ مثلاً: «۵۰ هزار تومان خرج ناهار کردم» یا «۲ میلیون از علی قرض گرفتم». 🌸`
  };
}

// API Route to Process Conversational Financial Statements
app.post('/api/parse-transaction', async (req, res) => {
  const { message, contextStats, history, recentTransactions } = req.body;

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message text is required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.log('[AI Server] No GEMINI_API_KEY, using rule-based local parser.');
    const fallback = localRuleBasedParser(message, contextStats, recentTransactions, history);
    return res.json(fallback);
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const currentDateISO = new Date().toISOString().split('T')[0];
    const recentTxFormatted = Array.isArray(recentTransactions) && recentTransactions.length > 0
      ? JSON.stringify(recentTransactions.slice(0, 15), null, 2)
      : '[]';

    const systemPrompt = `You are an expert, warm, and highly capable Persian Personal Accounting Assistant (حسابدار هوشمند شخصی).
You excel at understanding spoken speech transcriptions in all Persian dialects and regional accents (including Tehrani, Isfahani, Shirazi, Mashhadi, Northern/Gilaki/Mazani, Lori, Kurdish, Dari/Afghan Persian, Tajiki, and informal slangs).

Today's Date: ${currentDateISO}
Current Balance: ${contextStats?.balance ?? 0} Toman
Total Income: ${contextStats?.totalIncome ?? 0} Toman
Total Expenses: ${contextStats?.totalExpense ?? 0} Toman
Total Debts: ${contextStats?.totalDebts ?? 0} Toman
Total Credits: ${contextStats?.totalCredits ?? 0} Toman

STANDARD REFERENCE UNIT CONVERSION RATES (تومان):
- Dollar USD: 88,500 Toman
- Gold 18K (per gram): 5,350,000 Toman
- Emami Coin: 57,500,000 Toman
- Tether USDT: 88,700 Toman
- Bitcoin BTC: 5,900,000,000 Toman

  BEHAVIORAL AND COMMUNICATION INSTRUCTIONS:
- ABSOLUTELY NEVER say "من به اینترنت دسترسی ندارم" or "به سایت tgju.ir دسترسی ندارم" or output meta-disclaimers about your access to websites/internet!
- Always respond concisely, warmly, and directly as a helpful Persian personal accountant.
- DETAILED PERSON ACCOUNT STATEMENT RULE (صورت‌حساب و ریز تراکنش‌های اشخاص):
  * If the user asks for a person's detailed account statement or transaction breakdown in chat (e.g. "حساب آقای علی را با ریز تراکنش‌هاش بگو", "صورتحساب رضا رو بده", "ریز تراکنش‌های علی چیه؟"):
    - Filter all transactions from Recent Transactions List for that person's name.
    - Set "intent": "general_chat", "transaction": null.
    - Build a detailed, formatted Persian reply listing every single transaction line-by-line (Date, Type: طلب/بدهی/تسویه, Amount in Toman, Description) and conclude with the clear final net balance (مانده نهایی حساب)!
- CRITICAL ASSET PURCHASE & MULTI-TURN UNIT PRICE RULE (Tether, Gold, Dollars, Coins, Crypto):
  * Voice transcriptions often hear "هر تتر" as "هر ترم", "هر تیر", "هر دانه", "هر کدوم", "گرمی".
  * When the user buys or logs an asset specifying ONLY QUANTITY (e.g. "1000 تتر خریدم", "۱۰ گرم طلا خریدم") WITHOUT mentioning the price or total cost:
    - DO NOT record it as a transaction of 1,000 Tomans!
    - Set "intent": "general_chat", "transaction": null.
    - In "reply", ask the user politely for the unit or total price: "مبارکه! ۱,۰۰۰ تتر را هر کدام به چه قیمتی (یا کلاً چند تومان) خریدید تا دقیق براتون ثبت کنم؟ 💰"
  * When the user responds in the next message with a per-unit rate (e.g. "هر تتر ۱۸۶,۰۰۰ تومان", "هر ترم ۱۸۶ هزار تومان", "هر کدام ۱۸۶ هزار", "هر دانه 186000"):
    - LOOK AT THE CONVERSATION HISTORY! Identify the quantity N (e.g. N = 1000).
    - Calculate TOTAL TOMAN AMOUNT = Quantity N * Unit Price P (e.g. 1000 * 186,000 = 186,000,000 Tomans)!
    - NEVER record 186,000 Tomans as the standalone total! Always multiply Quantity * Unit Price!
    - Set "intent": "add_transaction" with total amount 186000000 Tomans and confirm warmly with quantity, unit price, and total amount!

Recent Transactions List in DB:
${recentTxFormatted}

SPECIAL DIALECT & SPOKEN VOICE RECOGNITION RULES:
- The input text comes directly from voice recognition (Speech-to-Text) and may contain dialectal words, regional pronunciations, slang, and filler words.
- Regional number & currency terms to recognize and convert to INTEGER Tomans:
  * "تومن", "تمن", "تومان", "چوق", "هزار چوق", "هزارتومن"
  * "دو و نیم میلیون" -> 2,500,000 | "پنج و نیم هزار" -> 5,500 | "نیم میلیون" -> 500,000
  * "پنجاه تومن" (usually means 50,000 Tomans in colloquial Iranian context unless explicitly 50 Tomans)
  * "صد تومن" -> 100,000 | "دویست تومن" -> 200,000 | "سیصد تومن" -> 300,000 | "پانصد تومن" / "پونصد" -> 500,000
  * "یک میلیون" / "یه مئلیون" / "یک ملیون" -> 1,000,000
- Spoken expense action verbs in dialects:
  * "خرج کردم", "پیاده شدم" (e.g. "پنجاه تومن پیاده شدم بابت بنزین"), "دادم بابت", "خریدمش", "پول دادم پای...", "خرجیدم", "سودام شد"
- Spoken income action verbs:
  * "گیرم اومد", "کاسب شدم", "دشت کردم", "حقوقم اومد", "پول اومد بحسابم", "واریز شد", "گرفتم"
- Spoken debt/loan verbs:
  * "دادم دست علی", "رد کردم به...", "قرض دادم", "گرفتم از...", "بدهکار شدم", "طلبکار شدم"
- Spoken deletion verbs:
  * "ور دار", "پاکش کن", "دیلیتش کن", "حذفش کن", "تراکنش قبلی رو بردار", "از بین ببر"
- Spoken edit verbs:
  * "بکنش...", "عوضش کن به...", "اصلاحش کن", "درستش کن", "تغییرش بده به..."

Rules for Intent Selection:
1. "delete_transaction": If user wants to delete/remove a transaction:
   - Identify targetTxId from Recent Transactions List (matching description, category, amount, or person, or the most recent if user says "آخرین" or "اخیر" or "تراکنش آخری").
   - Set "intent": "delete_transaction"
   - In "reply", confirm warmly in Persian which transaction was deleted.

2. "edit_transaction": If user wants to edit/update an existing transaction:
   - Identify targetTxId from Recent Transactions List.
   - Set "intent": "edit_transaction" and provide updatedFields.
   - In "reply", confirm warmly in Persian what changed.

3. "add_transaction": If user logs a new transaction:
   - Calculate exact Toman value correctly from dialect terms.
   - Determine category and transaction type ("expense", "income", "lend", "borrow", "settlement").

4. "query_summary" / "query_debts" / "query_expenses" / "general_chat".

You MUST respond strictly in valid JSON matching this schema:
{
  "intent": "add_transaction" | "delete_transaction" | "edit_transaction" | "query_summary" | "query_debts" | "query_expenses" | "general_chat",
  "targetTxId": string or null,
  "updatedFields": {
    "amount": number or null,
    "category": string or null,
    "description": string or null,
    "person": string or null,
    "type": string or null,
    "date": string or null
  } or null,
  "transaction": {
    "type": "expense" | "income" | "lend" | "borrow" | "settlement",
    "amount": number,
    "principalAmount": number or null,
    "profitAmount": number or null,
    "installmentsCount": number or null,
    "category": string,
    "person": string or null,
    "date": "YYYY-MM-DD",
    "description": string
  } or null,
  "reply": string
}`;

    // Build Gemini contents array including recent chat history for context
    const contents: any[] = [];
    if (Array.isArray(history) && history.length > 0) {
      for (const h of history.slice(-8)) {
        if (h && h.text) {
          contents.push({
            role: h.sender === 'user' || h.role === 'user' ? 'user' : 'model',
            parts: [{ text: String(h.text) }]
          });
        } else if (h && h.parts && Array.isArray(h.parts) && h.parts.length > 0) {
          contents.push({
            role: h.role === 'model' || h.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: String(h.parts[0].text || '') }]
          });
        }
      }
    }
    contents.push({ role: 'user', parts: [{ text: message }] });

    let responseText = '';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: contents,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intent: {
                type: Type.STRING,
                description: 'The classified action intent'
              },
              targetTxId: {
                type: Type.STRING,
                description: 'ID of target transaction for delete or edit'
              },
              updatedFields: {
                type: Type.OBJECT,
                properties: {
                  amount: { type: Type.NUMBER },
                  category: { type: Type.STRING },
                  description: { type: Type.STRING },
                  person: { type: Type.STRING },
                  type: { type: Type.STRING },
                  date: { type: Type.STRING }
                }
              },
              transaction: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  amount: { type: Type.NUMBER },
                  principalAmount: { type: Type.NUMBER },
                  profitAmount: { type: Type.NUMBER },
                  installmentsCount: { type: Type.NUMBER },
                  category: { type: Type.STRING },
                  person: { type: Type.STRING },
                  date: { type: Type.STRING },
                  description: { type: Type.STRING }
                }
              },
              reply: {
                type: Type.STRING,
                description: 'Persian natural conversation reply'
              }
            },
            required: ['intent', 'reply']
          }
        }
      });
      responseText = response.text?.trim() || '';
    } catch (primaryErr: any) {
      const errMessage = String(primaryErr?.message || primaryErr || '');
      if (errMessage.includes('429') || errMessage.includes('RESOURCE_EXHAUSTED')) {
        console.warn('[AI Server] Gemini API quota limit reached (429). Attempting fallback model or local rule engine.');
      } else {
        console.warn('[AI Server] Gemini primary call info:', primaryErr?.message || primaryErr);
      }

      try {
        const fallbackResponse = await ai.models.generateContent({
          model: 'gemini-1.5-flash',
          contents: contents,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json'
          }
        });
        responseText = fallbackResponse.text?.trim() || '';
      } catch (secondaryErr: any) {
        console.warn('[AI Server] Quota exhausted across models. Smoothly using Iranian accounting NLP engine.');
      }
    }

    if (responseText) {
      try {
        const parsed = JSON.parse(responseText);
        return res.json(parsed);
      } catch (err) {
        console.error('[AI Server] JSON parse error from model output:', err);
      }
    }

    // Fallback if model output wasn't clean JSON or model calls hit rate limits
    const fallback = localRuleBasedParser(message, contextStats, recentTransactions, history);
    return res.json(fallback);

  } catch (err: any) {
    console.warn('[AI Server] API handler fallback trigger:', err?.message || err);
    const fallback = localRuleBasedParser(message, contextStats, recentTransactions, history);
    return res.json(fallback);
  }
});

// Serve static public folder (manifest, icons, images)
app.use(express.static(path.join(process.cwd(), 'public')));

// Serve Web App Manifest and Icon files for PWA / Google Play Store requirements
app.get(['/manifest.json', '/site.webmanifest', '/manifest.webmanifest'], (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.sendFile(path.join(process.cwd(), 'public', 'manifest.json'));
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Service-Worker-Allowed', '/');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(process.cwd(), 'public', 'sw.js'));
});

app.get('/icon.svg', (req, res) => {
  res.type('image/svg+xml');
  res.sendFile(path.join(process.cwd(), 'public', 'icon.svg'));
});

app.get('/icon-512.png', (req, res) => {
  res.type('image/png');
  res.sendFile(path.join(process.cwd(), 'public', 'icon-512.png'));
});

app.get('/icon-192.png', (req, res) => {
  res.type('image/png');
  res.sendFile(path.join(process.cwd(), 'public', 'icon-192.png'));
});

// API Route for Market Reference Rates (Dollar, Gold, Coins, Tether, BTC)
app.get('/api/market-rates', (req, res) => {
  return res.json({
    usd: DEFAULT_MARKET_RATES.usd,
    gold18k: DEFAULT_MARKET_RATES.gold18k,
    sekkeEmami: DEFAULT_MARKET_RATES.sekkeEmami,
    tether: DEFAULT_MARKET_RATES.tether,
    btc: DEFAULT_MARKET_RATES.btc,
    lastUpdate: 'مرجع پایه'
  });
});

// Vite Integration & Serve
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Persian Accountant AI Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
