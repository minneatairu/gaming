export const COMIC_SYMBOLS = ['♡', '♥', '✦', '✧', '✶', '✷', '☽'];


const line = (speaker, text, metadata = {}) => ({ speaker, text, ...metadata });


// ------------------------------------------------------------
// CUPID SURVEILLANCE REGIONS
// ------------------------------------------------------------
//
// CUPID-I   → UK
// CUPID-II  → US
// CUPID-III → Germany
// CUPID-IV  → Worldwide
//
// CUPIDs track Benin listings by region and select designer listings by brand.

const CUPID = {
  UK: 0,
  US: 1,
  DE: 2,
  WORLDWIDE: 3,
};

const ALL_CUPIDS = [
  CUPID.UK,
  CUPID.US,
  CUPID.DE,
  CUPID.WORLDWIDE,
];

const MAX_TITLE_WORDS = 6;


// ------------------------------------------------------------
// BASIC TEXT HELPERS
// ------------------------------------------------------------

function clean(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function shortTitle(item, maxWords = MAX_TITLE_WORDS) {
  const title = clean(item?.title)
    .replace(/[“”"'‘’]/g, '')
    .replace(/…/g, '')
    .toLowerCase()
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

  if (!title) return null;

  return title
    .split(' ')
    .slice(0, maxWords)
    .join(' ')
    .replace(/\bgucci\b/gi, 'Gucci')
    .replace(/\bherm[eè]s\b/gi, 'Hermes');
}

function normalizedTitle(item) {
  return clean(item?.title)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleKey(item) {
  return normalizedTitle(item)
    .split(' ')
    .slice(0, 6)
    .join(' ');
}

function sellerKey(item) {
  return clean(
    item?.sellerUsername ||
      item?.seller ||
      item?.sellerName ||
      ''
  ).toLowerCase();
}


// ------------------------------------------------------------
// MULTI-CURRENCY PRICE HELPERS
// ------------------------------------------------------------
//
// Prices remain in the currency supplied by eBay.
//
// USD → $
// GBP → £
// EUR → €
//
// Dialogue uses the listing's native price. USD-equivalent eligibility
// for recommendations and cart saves is enforced by the archive/ranking pipeline.

function priceValue(item) {
  const amount = Number(item?.priceValue);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function currencySymbol(currency) {
  const code = String(currency || '').trim().toUpperCase();

  const symbols = {
    USD: '$',
    GBP: '£',
    EUR: '€',
  };

  return symbols[code] || code;
}

function formatPrice(amount, currency = 'USD') {
  const value = Number(amount);

  if (!Number.isFinite(value) || value < 1000) {
    return null;
  }

  const symbol = currencySymbol(currency);

  if (Math.abs(value) >= 1000) {
    const rounded =
      Math.ceil((value / 1000) * 10) / 10;

    return `${symbol}${String(rounded).replace(/\.0$/, '')}k`;
  }

  return `${symbol}${Math.round(value)}`;
}

function priceDelta(item, previousPriceValue) {
  const now = priceValue(item);
  const before = Number(previousPriceValue);

  if (
    now == null ||
    !Number.isFinite(before) ||
    before <= 0
  ) {
    return null;
  }

  const delta = now - before;

  return delta === 0 ? null : delta;
}


// ------------------------------------------------------------
// VINTAGE / DATE HELPERS
// ------------------------------------------------------------

function isVintageItem(item) {
  return /\b(?:vintage|antique)\b/i.test(
    clean(item?.title)
  );
}

function findVintageYear(item) {
  const validYear = (value) => {
    const matches =
      String(value || '').match(
        /\b(?:18|19|20)\d{2}\b/g
      ) || [];

    const era = String(value || "").match(/\b(18|19|20)(st|nd|rd|th)\s*(?:century|cent|c\.?)\b/i);
    if (era) return era[1] + era[2].toLowerCase() + " century";

    if (matches.length !== 1) return null;
    const year = Number(matches[0]);
    return year >= 1800 && year <= new Date().getFullYear() + 1 ? String(year) : null;
  };

  for (const aspect of item?.aspects || []) {
    if (
      !/year|date|period|century/i.test(
        String(aspect?.name || '')
      )
    ) {
      continue;
    }

    for (const value of aspect?.values || []) {
      const year = validYear(value);

      if (year) {
        return year;
      }
    }
  }

  const title = clean(item?.title);

  if (!isVintageItem(item)) {
    return null;
  }

  const contextualYear = title.match(
    /\b(?:vintage|antique|circa|c\.|dated|made in|manufactured in|from)\b[^0-9]{0,16}((?:18|19|20)\d{2})\b/i
  );

  if (contextualYear) {
    return validYear(contextualYear[1]);
  }

  return validYear(title);
}


// ------------------------------------------------------------
// BENIN HELPERS
// ------------------------------------------------------------

function titleIsBeninSearchCandidate(item) {
  const title = clean(item?.title)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  return (
    (title.includes('benin') && /\b(?:bronzes?|bronz[oi]|bronces?)\b/.test(title)) ||
    /\b(?:queen|reine|regina|reina) idia\b/.test(title) ||
    title.includes('hermes tresor royal du benin') ||
    title.includes('hermes royal treasure of benin')
  );
}

function isBrandWatchCandidate(item, categoryCode) {
  const title = clean(item?.title)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const matchesBrand = categoryCode === 'lvmh'
    ? title.includes('louis vuitton')
    : categoryCode === 'gucci'
      ? title.includes('gucci')
      : categoryCode === 'hermes'
        ? title.includes('hermes')
        : categoryCode === 'prada' && title.includes('prada');
  if (!matchesBrand) return false;

  const amount = currentQuestionPrice(item)?.amount ?? priceValue(item);
  return Number.isFinite(Number(amount)) && Number(amount) >= 1000;
}

function excludedBeninListing(item) {
  const title = clean(item?.title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ');

  return (
    title.includes('dan hicks') ||
    title.includes('the brutish museums') ||
    title.includes('book') ||
    /\b(?:yoruba|igbo|ashanti)\b/.test(title)
  );
}


// ------------------------------------------------------------
// REGIONAL CUPID ASSIGNMENT
// ------------------------------------------------------------

function speakerForBeninMarketplace(item) {
  const title = clean(item?.title)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  // Assign the Hermès Trésor Royal du Bénin scarf to CUPID-III in every marketplace.
  if (
    title.includes('hermes') &&
    (
      title.includes('tresor royal du benin') ||
      title.includes('royal treasure of benin')
    )
  ) {
    return CUPID.DE;
  }

  const marketplace = String(
    item?.marketplace || ''
  ).toUpperCase();

  const speakers = {
    UK: CUPID.UK,
    GB: CUPID.UK,
    US: CUPID.US,
    DE: CUPID.DE,
    WORLDWIDE: CUPID.WORLDWIDE,
  };

  return (
    speakers[marketplace] ??
    CUPID.WORLDWIDE
  );
}

function speakerForCandidate(facts) {
  return speakerForBeninMarketplace(facts.item);
}


// ------------------------------------------------------------
// SESSION MEMORY
// ------------------------------------------------------------

// ------------------------------------------------------------
// FACT BUILDING
// ------------------------------------------------------------

function makeFacts(candidate, memoryState) {
  const {
    category,
    item,
    change,
    recommendation,
  } = candidate;

  const price = priceValue(item);

  const currency = String(
    item?.priceCurrency || ''
  ).toUpperCase();

  const delta =
    change?.kind === 'askingPriceChanged'
      ? priceDelta(
          item,
          change.previousPriceValue
        )
      : null;

  return {
    category: category.code,

    item,

    id: item.id,

    title: shortTitle(item),

    price,

    currency,

    priceText:
      price != null
        ? formatPrice(
            price,
            currency
          )
        : null,

    delta,

    deltaText:
      delta != null
        ? formatPrice(
            Math.abs(delta),
            currency
          )
        : null,

    isNew:
      change?.kind === 'newlyObserved',

    isRecommendation: Boolean(recommendation),

    priceUp:
      delta != null && delta > 0,

    priceDown:
      delta != null && delta < 0,

    memory: memoryState,
  };
}


// ------------------------------------------------------------
// MEMORY REMARKS
// ------------------------------------------------------------

function isAuctionListing(item) {
  return (item?.buyingOptions || []).some(
    (option) => String(option).toUpperCase() === 'AUCTION'
  );
}

function auctionPriceReply(item) {
  const bidCount = Number(item?.bidCount);
  const currentBid = Number(item?.currentBidPriceValue);
  const listedPrice = Number(item?.priceValue);
  const hasCurrentBid = Number.isFinite(currentBid) && currentBid > 0;
  const amount = hasCurrentBid ? currentBid : listedPrice;

  if (!Number.isFinite(amount) || amount <= 0) {
    return 'No auction price listed.';
  }
  const currency = item?.currentBidPriceCurrency || item?.priceCurrency;
  if (!hasVisiblePrice(item, amount, currency)) {
    return null;
  }

  const price = formatVisiblePrice(item, amount, currency);
  const hasBidCount = item?.bidCount != null && Number.isFinite(bidCount);
  const label = hasBidCount
    ? bidCount > 0 ? 'Current bid is' : 'Starting bid is'
    : hasCurrentBid ? 'Current bid is' : 'Listed price is';
  return `It’s an auction. ${label} ${price}.`;
}

function aspectSummary(item, namePattern) {
  const details = (item?.aspects || [])
    .filter((aspect) => namePattern.test(String(aspect?.name || '')))
    .map((aspect) => {
      const name = clean(aspect?.name);
      const values = (aspect?.values || [])
        .map((value) => clean(value))
        .filter(Boolean);
      return values.length ? `${name}: ${values.join(', ')}` : null;
    })
    .filter(Boolean)
    .slice(0, 3);

  return details.length ? details.join('; ') : null;
}

function emphasizedQuestion(prompt, random) {
  const marks = 1 + Math.floor(random() * 3);
  return `${prompt}${'?'.repeat(marks)}`;
}

function listedPriceReply(item) {
  const amount = priceValue(item);
  if (amount == null) return 'No price listed.';
  if (!hasVisiblePrice(item, amount, item?.priceCurrency)) return null;
  const price = formatVisiblePrice(item, amount, item?.priceCurrency);
  return price ? `Listed price is ${price}.` : 'No price listed.';
}

function buildBrandWatchConversation(item, categoryCode, assignedCupid, random, isRecommendation = false) {
  const brand = categoryCode === 'lvmh' ? 'LV' : categoryCode === 'gucci' ? 'Gucci' : categoryCode === 'prada' ? 'Prada' : 'Hermes';
  const otherSpeakers = ALL_CUPIDS.filter((speaker) => speaker !== assignedCupid);
  const asker = otherSpeakers[Math.floor(random() * otherSpeakers.length)];
  const discoveryLabel = brand;
  const reactions = [
    `Ahhhh!!! ${discoveryLabel}!!!!!`,
    `OMG!!!! ${discoveryLabel}!!!!!`,
    `${discoveryLabel}!!!!`,
  ];
  const decorateDesignerLine = (text) => {
    const symbol = COMIC_SYMBOLS[Math.floor(random() * COMIC_SYMBOLS.length)];
    const count = 1 + Math.floor(random() * 5);
    const flourish = Array.from({ length: count }, () => `${symbol}\uFE0E`).join('');
    return `${text} ${flourish}`;
  };
  const discovery = decorateDesignerLine(reactions[Math.floor(random() * reactions.length)]);
  const inquiry = listingInquiry(item, random, {});
  const lines = [
    line(assignedCupid, discovery, { thought: true, designerDiscovery: true }),
  ];
  if (inquiry) {
    lines.push(line(asker, decorateDesignerLine(inquiry.question), {
      detailQuestion: inquiry.topic,
    }));
    lines.push(line(assignedCupid, decorateDesignerLine(inquiry.answer), {
      detailAnswer: inquiry.topic,
      priceStarburstText: inquiry.topic === 'price' ? inquiry.priceStarburstText : null,
      thought: Boolean(inquiry.thought),
      asksVintageDate: inquiry.topic === 'year',
    }));
  }
  if (isRecommendation) {
    lines.push(line(assignedCupid, ['Added to cart', 'Adding to cart'][Math.floor(random() * 2)], {
      isRecommendationLine: true,
    }));
  }
  return lines;
}

function listingLocation(item) {
  return clean(item?.itemLocation?.stateOrProvince) || null;
}

function hasVisiblePrice(_item, amount, _currency) {
  const value = Number(amount);
  return Number.isFinite(value) && value >= 1000;
}

function formatVisiblePrice(item, amount, currency) {
  if (!hasVisiblePrice(item, amount, currency)) return null;
  const value = Number(amount);
  const normalizedCurrency = String(currency || '').trim().toUpperCase();
  if (normalizedCurrency === 'USD' && value < 1000) return null;
  if (value >= 1000) return formatPrice(value, normalizedCurrency);
  return `${currencySymbol(currency)}${Math.ceil(value)}`;
}

function currentQuestionPrice(item) {
  if (isAuctionListing(item)) {
    const currentBid = Number(item?.currentBidPriceValue);
    if (item?.currentBidPriceValue != null && Number.isFinite(currentBid) && currentBid > 0) {
      return { amount: currentBid, currency: item?.currentBidPriceCurrency || item?.priceCurrency };
    }
  }
  const amount = priceValue(item);
  return amount == null ? null : { amount, currency: item?.priceCurrency };
}

function availableInquiryData(item) {
  const year = findVintageYear(item);
  const dimensions = aspectSummary(item, /dimension|measurement|height|width|depth|length|diameter/i);
  const weight = aspectSummary(item, /weight|mass/i);
  const price = currentQuestionPrice(item);

  return {
    location: listingLocation(item),
    dimensions,
    weight,
    price: price && hasVisiblePrice(item, price.amount, price.currency) ? price : null,
    year,
  };
}

function listingInquiry(item, random, topicCounts) {
  const data = availableInquiryData(item);
  const topics = Object.keys(data).filter((topic) => Boolean(data[topic]));
  if (!topics.length) return null;

  // Balance only across facts present on this listing. Missing fields never
  // enter the pool, so they cannot generate unsupported questions or answers.
  const leastUsed = Math.min(...topics.map((topic) => topicCounts[topic] || 0));
  const balancedTopics = topics.filter((topic) => (topicCounts[topic] || 0) === leastUsed);
  const topic = balancedTopics[Math.floor(random() * balancedTopics.length)];
  topicCounts[topic] = (topicCounts[topic] || 0) + 1;

  if (topic === "location") {
    const questions = ["Where"];
    return {
      topic,
      question: emphasizedQuestion(questions[Math.floor(random() * questions.length)], random),
      answer: data.location,
    };
  }
  if (topic === "price") {
    const questions = isAuctionListing(item)
      ? ["Auction Price", "Starting Price", "Cost", "How Much", "Price"]
      : ["Price", "How Much", "Cost"];
    const answer = isAuctionListing(item) ? auctionPriceReply(item) : listedPriceReply(item);
    return {
      topic,
      question: emphasizedQuestion(questions[Math.floor(random() * questions.length)], random),
      answer,
      priceStarburstText: formatVisiblePrice(item, data.price.amount, data.price.currency),
    };
  }
  if (topic === "dimensions") {
    const questions = ["Dimensions", "How Wide", "How Tall"];
    return {
      topic,
      question: emphasizedQuestion(questions[Math.floor(random() * questions.length)], random),
      answer: data.dimensions,
    };
  }
  if (topic === "weight") {
    const questions = ["Weight", "How Heavy"];
    return {
      topic,
      question: emphasizedQuestion(questions[Math.floor(random() * questions.length)], random),
      answer: data.weight,
    };
  }

  const century = /century/i.test(data.year);
  const yearQuestions = century
    ? ["Date", "Which Period", "Century"]
    : ["Year", "What Year", "How Old", "Production Date"];
  return {
    topic: "year",
    question: emphasizedQuestion(yearQuestions[Math.floor(random() * yearQuestions.length)], random),
    answer: `Date listed: ${data.year}`,
  };
}

const regionNames = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });

function bronzeLocationQuestions(item) {
  const { city, stateOrProvince, country } = item.itemLocation ?? {};
  const region = /^[A-Z]{2}$/i.test(country ?? '') ? regionNames.of(country.toUpperCase()) : country;
  const parts = [city, stateOrProvince, region]
    .map(clean)
    .filter(part => part && !/^(?:unknown|not specified|not listed|world\s*wide|n\/?a|—)$/i.test(part));
  const location = parts.filter((part, index) =>
    parts.findIndex(value => value.toLowerCase() === part.toLowerCase()) === index).join(', ');
  const answer = location || 'Not listed';
  return ['Location?', 'Where is it?', 'Where did you find it?'].map(question => [question, answer]);
}

// Accept dates from production-related item specifics, never the date the listing went live.
const productionAspectName = /^(?:(?:item )?age|era|century|(?:production |time )?period(?: manufactured)?|(?:year|date) (?:of )?(?:manufacture|manufactured|creation|production|origin|made)|(?:production|manufacture|creation) (?:year|date))$/i;
const objectDate = /\b(?:pre[- ]\d{3,4}|\d{1,2}(?:st|nd|rd|th)(?:\s*[-–]\s*\d{1,2}(?:st|nd|rd|th))?[- ]century|\d{3,4}(?:s|\s*[-–]\s*\d{2,4})?)\b/i;
const precolonial = /\bpre[- ]?colonial\b/i;
const styleOnly = /\b(?:style|replica|reproduction|copy|inspired|attributed|possibly|not)\b/i;

function bronzeAgeQuestions(item) {
  const dates = (item.aspects ?? [])
    .filter(aspect => productionAspectName.test(clean(aspect.name)))
    .flatMap(aspect => (aspect.values ?? []).map(clean));
  const title = clean(item.title);
  const datedTitle = title.match(/\b(made in|produced in|manufactured in|dated|circa)\s+(.+)/i);
  const explicitDate = datedTitle?.[2].match(objectDate)?.[0];
  const titlePeriod = title.match(/\b(?:pre[- ]1897|\d{1,2}(?:st|nd|rd|th)[- ]century)\b/i)?.[0];
  const titleDate = explicitDate && datedTitle[1].toLowerCase() === 'circa'
    ? `${datedTitle[1]} ${explicitDate}`
    : explicitDate ?? titlePeriod;
  const date = [...dates, styleOnly.test(title) ? null : titleDate]
    .find(value => value && objectDate.test(value) && !styleOnly.test(value));
  const questions = [];
  if (date) {
    questions.push(['How old is it?', date], ['When was it made?', date], ['Production date?', date]);
  }
  const claim = [...dates, title].filter(value => !styleOnly.test(value)).map(value => value.match(precolonial)?.[0]).find(Boolean);
  if (claim) questions.push(['Is it precolonial?', claim]);
  return questions;
}

function bronzeInquiry(item, random, topicCounts) {
  const topics = [
    { name: 'location', questions: bronzeLocationQuestions(item) },
    { name: 'year', questions: bronzeAgeQuestions(item) },
  ].filter(topic => topic.questions.length);
  if (!topics.length) return null;

  const leastUsed = Math.min(...topics.map(topic => topicCounts[topic.name] || 0));
  const balanced = topics.filter(topic => (topicCounts[topic.name] || 0) === leastUsed);
  const { name, questions } = balanced[Math.floor(random() * balanced.length)];
  topicCounts[name] = leastUsed + 1;
  const [question, answer] = questions[Math.floor(random() * questions.length)];
  return { topic: name, question, answer };
}

function buildConversation(
  facts,
  random,
  questionTopicCounts
) {
  const lines = [];
  const subjectSpeaker = speakerForCandidate(facts);
  const title = facts.title;
  if (!title) return lines;

  lines.push(line(subjectSpeaker, title));

  const recommendationText = facts.isRecommendation
    ? ['Added to cart', 'Adding to cart'][Math.floor(random() * 2)]
    : null;

  const inquiry = bronzeInquiry(facts.item, random, questionTopicCounts);
  const otherSpeakers = ALL_CUPIDS.filter(
    (speaker) => speaker !== subjectSpeaker
  );
  const asker = otherSpeakers[Math.floor(random() * otherSpeakers.length)];

  if (inquiry) {
    lines.push(line(asker, inquiry.question, {
      detailQuestion: inquiry.topic,
    }));
    lines.push(line(subjectSpeaker, inquiry.answer, { detailAnswer: inquiry.topic }));
  }

  if (recommendationText) {
    lines.push(line(subjectSpeaker, recommendationText, { isRecommendationLine: true }));
  }

  return lines.slice(0, 4);
}

// ------------------------------------------------------------
// CANDIDATE KIND
// ------------------------------------------------------------

function candidateKind(facts) {
  if (facts.priceUp) return 'beninPriceUp';
  if (facts.priceDown) return 'beninPriceDown';
  return 'beninNew';
}


// ------------------------------------------------------------
// DIALOGUE SELECTOR
// ------------------------------------------------------------

export function createDialogueSelector({
  random = Math.random,
} = {}) {
  // Ephemeral pacing/selection bookkeeping only; shared listing history comes from Supabase.
  const memory = { pacing: {}, listings: {}, cycles: {}, recommendations: {} };
  const questionTopicCounts = {};
  let ordinaryDialoguesSinceRecommendation = 0;

  return (feed, { statusOnly = false } = {}) => {
    const categories = (feed?.categories || []).filter(
      (category) =>
        ['benin', 'gucci', 'hermes', 'lvmh', 'prada'].includes(category?.code) &&
        Array.isArray(category.dialogueItems)
    );
    const candidates = [];
    const poolKey = 'dialogue:' + new Date().toISOString().slice(0, 10);
    if (memory.pacing.day !== poolKey) {
      memory.pacing = { day: poolKey, lowPriceBronzeStreak: 0, nextDesignerAt: 3 + Math.min(1, Math.floor(random() * 2)) };
    }

    for (const category of categories) {
      const recommendationsById = new Map(
        (Array.isArray(category.recommendations) ? category.recommendations : [])
          .filter((recommendation) => recommendation?.item?.id)
          .map((recommendation) => [
            String(recommendation.item.id),
            recommendation,
          ])
      );
      const changesById = new Map(
        (Array.isArray(category.changes) ? category.changes : [])
          .filter((change) => change?.item?.id)
          .map((change) => [String(change.item.id), change])
      );

      const dialogueItemById = new Map(
        category.dialogueItems
          .filter((item) => item?.id)
          .map((item) => [String(item.id), item])
      );
      for (const recommendation of Array.isArray(category.recommendations) ? category.recommendations : []) {
        if (recommendation?.item?.id && !dialogueItemById.has(String(recommendation.item.id))) {
          dialogueItemById.set(String(recommendation.item.id), recommendation.item);
        }
      }

      for (const sourceItem of dialogueItemById.values()) {
        if (!sourceItem?.id) continue;

        const item = { ...sourceItem, category: category.code };
        const normalizedCandidateTitle = clean(item?.title)
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();
        const isHermesRoyalTreasure = category.code === 'benin' &&
          normalizedCandidateTitle.includes('hermes') &&
          (normalizedCandidateTitle.includes('tresor royal du benin') ||
            normalizedCandidateTitle.includes('royal treasure of benin'));
        const isBeninListing = category.code === 'benin' &&
          titleIsBeninSearchCandidate(item) && !excludedBeninListing(item);
        const isBrandWatch = (['lvmh', 'gucci', 'hermes', 'prada'].includes(category.code) &&
          isBrandWatchCandidate(item, category.code)) || isHermesRoyalTreasure;
        if (!isBeninListing && !isBrandWatch) continue;

        const sourceChange = changesById.get(String(item.id));
        const change = sourceChange
          ? {
              ...sourceChange,
              kind: sourceChange.kind === 'priceChanged'
                ? 'askingPriceChanged'
                : sourceChange.kind,
            }
          : null;
        const recommendation =
          recommendationsById.get(String(item.id)) ?? null;
        const candidate = {
          category,
          item,
          change,
          recommendation,
        };
        const facts = makeFacts(candidate, { seenListing: false, sameTitleCount: 0, sameSellerCount: 0, previousSeenPrice: NaN, sameTitleDifferentSeller: false });
        candidates.push({
          ...candidate,
          facts,
          isBrandWatch,
          isHermesRoyalTreasure,
          brandCategoryCode: isHermesRoyalTreasure ? 'hermes' : category.code,
        });
      }
    }

    if (!candidates.length) return null;

    // Keep consumed IDs across archive refreshes. New listings join the
    // current cycle; an exhausted pool stays quiet until an unseen listing arrives.
    const legacyCycleKeys = Object.keys(memory.cycles).filter(
      (key) => key.startsWith('dialogue:') && !/^dialogue:\d{4}-\d{2}-\d{2}$/.test(key)
    );
    const savedIds = Array.isArray(feed?.savedItemIds)
      ? feed.savedItemIds.map(String)
      : [];
    const sharedSeenIds = Array.isArray(feed?.sharedSeenItemIds)
      ? feed.sharedSeenItemIds.map(String)
      : [];
    const ordinaryUsedIds = new Set([
      ...(memory.cycles[poolKey] || []),
      ...legacyCycleKeys.flatMap((key) => memory.cycles[key] || []),
      ...Object.keys(memory.listings),
      ...savedIds,
      ...sharedSeenIds,
    ].map(String));
    const recommendationUsedIds = new Set([
      ...Object.keys(memory.recommendations || {}),
      ...savedIds,
    ].map(String));
    legacyCycleKeys.forEach((key) => delete memory.cycles[key]);
    const remaining = candidates.filter((candidate) => {
      const id = String(candidate.item.id);
      return candidate.recommendation
        ? !recommendationUsedIds.has(id)
        : !ordinaryUsedIds.has(id);
    });
    const bronzeCandidates = remaining.filter((candidate) => !candidate.isBrandWatch);
    const designerCandidates = remaining.filter((candidate) => candidate.isBrandWatch);
    const beninListingsExhausted = Boolean(
      categories.find((category) => category.code === 'benin')?.observedAt
    ) && bronzeCandidates.length === 0;
    if (statusOnly) return { exhausted: remaining.length === 0, beninListingsExhausted };
    if (!remaining.length) return { exhausted: true, beninListingsExhausted };

    // Designer volume and recommendation scores must not displace the bronze focus.
    const designerInterruptionDue = memory.pacing.lowPriceBronzeStreak >= memory.pacing.nextDesignerAt;
    const topicPool = bronzeCandidates.length
      ? (designerInterruptionDue && designerCandidates.length ? designerCandidates : bronzeCandidates)
      : designerCandidates;

    // Let the wider dialogue pool breathe, while guaranteeing that an
    // unspoken recommendation is surfaced at least once every three listings.
    const unspokenRecommendations = topicPool.filter(
      (candidate) => candidate.recommendation
    );
    const ordinaryCandidates = topicPool.filter(
      (candidate) => !candidate.recommendation
    );
    let pool = topicPool;
    if (unspokenRecommendations.length) {
      const forceRecommendation = ordinaryDialoguesSinceRecommendation >= 2;
      if (!ordinaryCandidates.length || forceRecommendation || random() < 0.35) {
        pool = unspokenRecommendations;
        ordinaryDialoguesSinceRecommendation = 0;
      } else {
        pool = ordinaryCandidates;
        ordinaryDialoguesSinceRecommendation += 1;
      }
    } else {
      ordinaryDialoguesSinceRecommendation = 0;
    }

    pool.sort(
      (a, b) =>
        Number(a.facts.memory.seenListing) -
          Number(b.facts.memory.seenListing) ||
        Number(Boolean(a.item.bronzeCarryover)) - Number(Boolean(b.item.bronzeCarryover)) ||
        random() - 0.5
    );

    const candidate = pool[0];
    const isBrandWatch = candidate.isBrandWatch;
    const assignedCupid = candidate.isHermesRoyalTreasure
      ? CUPID.DE
      : candidate.category.code === 'lvmh'
        ? CUPID.UK
        : candidate.category.code === 'hermes'
          ? CUPID.DE
          : candidate.category.code === 'gucci'
            ? CUPID.US
            : candidate.category.code === 'prada'
              ? CUPID.WORLDWIDE
              : speakerForBeninMarketplace(candidate.item);
    const lines = isBrandWatch
      ? buildBrandWatchConversation(
          candidate.item,
          candidate.brandCategoryCode,
          assignedCupid,
          random,
          Boolean(candidate.recommendation)
        )
      : buildConversation(candidate.facts, random, questionTopicCounts);
    if (!lines.length) return null;
    // Designer assignments are fixed: CUPID-II follows Gucci; CUPID-IV follows Prada.

    const selectedId = String(candidate.item.id);
    if (candidate.recommendation) {
      memory.recommendations[selectedId] = Date.now();
      const recommendationIds = Object.keys(memory.recommendations)
        .sort((a, b) => Number(memory.recommendations[a]) - Number(memory.recommendations[b]));
      recommendationIds.slice(0, Math.max(0, recommendationIds.length - 500))
        .forEach((id) => delete memory.recommendations[id]);
    } else {
      ordinaryUsedIds.add(selectedId);
      memory.cycles[poolKey] = [...ordinaryUsedIds];
    }

    const cycleKeys = Object.keys(memory.cycles);
    for (const oldKey of cycleKeys.slice(0, Math.max(0, cycleKeys.length - 12))) {
      delete memory.cycles[oldKey];
    }

    if (isBrandWatch) {
      memory.pacing.lowPriceBronzeStreak = 0;
      memory.pacing.nextDesignerAt = 3 + Math.min(1, Math.floor(random() * 2));
    } else {
      // Use the listing's native currency, and the current bid for auctions.
      // An unknown price breaks the streak rather than being treated as zero.
      const price = currentQuestionPrice(candidate.item);
      const hasPrice = candidate.item.priceValue != null && String(candidate.item.priceValue).trim() !== '';
      const hasBid = isAuctionListing(candidate.item) && candidate.item.currentBidPriceValue != null && Number(candidate.item.currentBidPriceValue) > 0;
      const belowThreshold = (hasPrice || hasBid) && price && Number.isFinite(price.amount) && price.amount >= 0 && price.amount < 1000;
      memory.pacing.lowPriceBronzeStreak = belowThreshold ? memory.pacing.lowPriceBronzeStreak + 1 : 0;
    }

    return {
      lines,
      beninListingsExhausted,
      assignedCupid,
      item: candidate.item,
      category: candidate.category.code,
      observedAt: candidate.category.observedAt,
      kind: isBrandWatch ? 'brandWatch' : candidateKind(candidate.facts),
      distractionReason: isBrandWatch && designerInterruptionDue && bronzeCandidates.length ? 'low-price-bronze-streak' : null,
      facts: candidate.facts,
      isRecommendation: Boolean(candidate.recommendation),
      recommendationScore: candidate.recommendation?.score ?? null,
      vintageYear: findVintageYear(candidate.item),
    };
  };
};
