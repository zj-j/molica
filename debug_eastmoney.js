const https = require("https");
const url =
    "https://push2.eastmoney.com/api/qt/stock/trends2/get?secid=1.600519&fields1=f1,f2,f3,f4&fields2=f56,f51,f53,f58&ndays=1";
// We expect: Vol, Time, Price, Avg
// If API respects order: [Vol, Time, Price, Avg]
// If API ignores order: Maybe [Time, ...]

https
    .get(url, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
            try {
                let json = data.trim().startsWith("{")
                    ? JSON.parse(data)
                    : JSON.parse(
                          data.substring(
                              data.indexOf("(") + 1,
                              data.lastIndexOf(")")
                          )
                      );

                if (json.data && json.data.trends) {
                    console.log("Trends Sample (f56,f51,f53,f58):");
                    console.log(json.data.trends.slice(0, 5));
                } else {
                    // ...existing code...
                    // ...existing code...
                    console.log("No trends!");
                }
            } catch (e) {
                console.error("Parse error:", e);
                console.log("Raw data sample:", data.substring(0, 100));
            }
        });
    })
    .on("error", (e) => console.error(e));
