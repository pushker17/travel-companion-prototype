import './vendor/pdfjs-5.6.205/pdf.worker.min.mjs';
/* Local PDF text worker. No rendering, no external fetch or socket APIs.
   The exact same-origin module path is fixed by the application, never by PDF data.
   Blocking these APIs is defence in depth, not a substitute for browser isolation. */
for (const name of ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','WebTransport']) {
 if (name in globalThis) Object.defineProperty(globalThis,name,{value:undefined,writable:false,configurable:false});
}
globalThis.postMessage({tcPdfWorkerReady:true});
