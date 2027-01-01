import { FREE_URL, handoverAt, PRIMARY_URL } from "@/lib/site-url";

/* Runs before anything is drawn, and only on the paid domain. Close to an
 * unrenewed expiry it moves the visitor to the same page on the free address;
 * before that it registers the worker that covers the day after. */
export async function DomainHandover() {
  const host = new URL(PRIMARY_URL).hostname;
  const code = `(function(l){if(l.hostname!==${JSON.stringify(host)})return;if(Date.now()>=${await handoverAt()}){l.replace(${JSON.stringify(FREE_URL)}+l.pathname+l.search+l.hash);return}if("serviceWorker"in navigator)addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})})(location)`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
