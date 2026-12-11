const url=process.env.TEST_URL || "http://localhost:5000/api/readings";
if(!process.env.DEVICE_API_KEY)throw new Error("Set DEVICE_API_KEY");
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
console.log("Sending SIMULATED data to device SIMULATED_01. Ctrl+C to stop.");
while(true){
 const t=Date.now()/10000;
 const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","x-device-key":process.env.DEVICE_API_KEY},body:JSON.stringify({deviceId:"SIMULATED_01",temperature:28+Math.sin(t),humidity:55+Math.cos(t)*3,voltage:18+Math.sin(t/2),current:1.2+Math.cos(t/3)*.3,rssi:-65})});
 console.log(response.status,await response.text());
 await sleep(5000);
}
