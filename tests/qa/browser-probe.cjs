'use strict';
(async()=>{const {chromium}=require('playwright');const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});await b.close();console.log('Local Chromium available.')})().catch(e=>{console.error(e.message);process.exitCode=1});
