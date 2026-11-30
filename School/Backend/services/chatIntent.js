// Which student messages get a fixed support reply instead of the AI. Study questions must never match:
// "plant", "cos theta", "percentage error" and "cost of 5 pens" are lessons, not support requests.
const any = (...parts) => new RegExp(parts.join("|"), "i");

const SUBSCRIPTION = any(
  String.raw`\b(?:subscriptions?|subscribe)\b`,
  String.raw`\bpremium (?:plan|account|access|version)\b`,
  String.raw`\bupgrade (?:my |the )?(?:plan|account)\b`,
  String.raw`\b(?:kanthast|your) (?:pricing|prices?|plans?|fees?)\b`,
  String.raw`\b(?:pricing|price|plans?|fees?|cost) (?:of|for) (?:the |this |your )?(?:kanthast|course|app|premium|videos?|lessons?|lectures?)\b`,
  String.raw`\bhow much (?:is|does) (?:kanthast|the course|the app|premium)\b`,
  String.raw`^\W*(?:pricing|prices?|plans?|fees?)\W*$`
);

const CONTENT = String.raw`(?:videos?|lessons?|lectures?|content)`;
const LOCKED_VIDEO = any(
  String.raw`\b${CONTENT}\b[^.?!]{0,30}\b(?:locked|unlock(?:ed)?)\b`,
  String.raw`\b(?:locked|unlock)\b[^.?!]{0,20}\b${CONTENT}\b`
);

const THING = String.raw`(?:interface|videos?|player|app|website|site|page|screen|layout|log ?in|sign ?in|sign ?up|otp|upload|password)`;
const FAULT = String.raw`(?:not working|isn'?t working|doesn'?t work(?:ing)?|won'?t (?:load|play|open|start)|not (?:loading|playing|opening|showing|received|coming)|broken|crash(?:es|ing|ed)?|stuck|buffering|blank)`;
const INTERFACE_ISSUE = any(
  String.raw`\b${THING}\b[^.?!]{0,30}\b${FAULT}\b`,
  String.raw`\b${FAULT}\b[^.?!]{0,30}\b${THING}\b`,
  String.raw`\b(?:error|bug) (?:in|on|with) (?:the |this |your )?${THING}\b`,
  String.raw`\b${THING} (?:error|bug)\b`,
  String.raw`\b(?:can'?t|cannot|unable to) (?:log ?in|sign ?in|sign ?up)\b`,
  String.raw`\b(?:can'?t|cannot|unable to) (?:play|watch|load|open|access|upload)\b[^.?!]{0,30}\b(?:videos?|lessons?|lectures?|app|website|page|file)\b`,
  String.raw`\breport (?:a |an )?(?:bug|issue|problem)\b`
);

// Phones type a curly apostrophe ("can’t"), so compare against the plain one.
const plain = (text) => String(text || "").replace(/’/g, "'");

export const isSubscriptionQuestion = (text) => SUBSCRIPTION.test(plain(text));
export const isLockedVideoQuestion = (text) => LOCKED_VIDEO.test(plain(text));
export const isInterfaceIssueMessage = (text) => INTERFACE_ISSUE.test(plain(text));
