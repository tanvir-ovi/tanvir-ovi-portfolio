/* Small user-agent reader: device type, browser and OS families only. */

const BOT =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link|whatsapp|telegram|discord|preview|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|go-http|java\/|httpclient|scrapy|phantom|selenium|puppeteer|playwright|vercel-|semrush|ahrefs|mj12|dotbot|petal|yandex|baidu|bytespider|gptbot|claudebot|perplexity|ccbot|applebot|amazonbot/i;

export function isBot(ua: string): boolean {
  return !ua || ua.length < 20 || BOT.test(ua);
}

export function device(ua: string, screenWidth: number): string {
  if (/ipad|tablet|kindle|silk|playbook/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return "Tablet";
  if (/mobi|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua)) return "Mobile";
  if (screenWidth && screenWidth < 768) return "Mobile";
  return "Desktop";
}

export function browser(ua: string): string {
  if (/edg(e|a|ios)?\//i.test(ua)) return "Edge";
  if (/opr\/|opera/i.test(ua)) return "Opera";
  if (/samsungbrowser/i.test(ua)) return "Samsung Internet";
  if (/ucbrowser/i.test(ua)) return "UC Browser";
  if (/yabrowser/i.test(ua)) return "Yandex";
  if (/fbav|fban|instagram|linkedinapp|line\//i.test(ua)) return "In-app (social)";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/crios|chrome|chromium/i.test(ua)) return "Chrome";
  if (/safari/i.test(ua)) return "Safari";
  return "Other";
}

export function os(ua: string): string {
  if (/windows nt/i.test(ua)) return "Windows";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/mac os x|macintosh/i.test(ua)) return "macOS";
  if (/android/i.test(ua)) return "Android";
  if (/cros/i.test(ua)) return "ChromeOS";
  if (/linux/i.test(ua)) return "Linux";
  return "Other";
}
