const https = require("https");

// Leou Share (002131) - Shenzhen (0)
// SecID rules in stockApi.js: 6xxx -> 1.xxx, else -> 0.xxx
const secId = "0.002131";

// Try more fields to find preClose
const url = `https://push2.eastmoney.com/api/qt/stock/trends2/get?secid=${secId}&fields1=f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13,f14,f15,f16,f17,f18,f19&fields2=f51,f53,f58,f56&ndays=1`;

console.log("Fetching URL:", url);

https
    .get(url, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
            try {
                // It might be JSON or JSONP-like depending on parameters, but trends2/get usually returns JSON if no cb provided?
                // Wait, the client code uses JSONP. Let's see raw output.
                console.log("Raw Start:", data.substring(0, 100));

                // If it's valid JSON directly (Eastmoney trends2 usually is if no cb)
                let json = JSON.parse(data);

                if (json.data) {
                    // Print keys and non-array values
                    const snapshot = {};
                    for (let key in json.data) {
                        if (Array.isArray(json.data[key])) {
                            snapshot[
                                key
                            ] = `[Array length ${json.data[key].length}]`;
                        } else {
                            snapshot[key] = json.data[key];
                        }
                    }
                    console.log(
                        "Data Snapshot:",
                        JSON.stringify(snapshot, null, 2)
                    );
                } else {
                    console.log("No data found in response");
                }
            } catch (e) {
                console.error("Parse error:", e);
            }
        });
    })
    .on("error", (e) => console.error(e));
