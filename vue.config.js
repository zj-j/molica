/*
 * @Author: 张继
 * @Date: 2026-02-01 17:54:18
 * @LastEditors: KING\14263 1426366063@qq.com
 * @LastEditTime: 2026-02-01 21:14:36
 * @FilePath: \my-project\vue.config.js
 * @Description:
 *
 * Copyright (c) 2026 by ${git_name_email}, All Rights Reserved.
 */
const { defineConfig } = require("@vue/cli-service");
module.exports = defineConfig({
    transpileDependencies: true,
    lintOnSave: false,
    devServer: {
        host: "0.0.0.0",
        port: 8080,
        client: {
            webSocketURL: "ws://0.0.0.0:8080/ws",
            overlay: false,
        },
        headers: {
            "Access-Control-Allow-Origin": "*",
        },
        proxy: {
            // 1. 日K线接口 (历史数据服务器)
            "/api-kline": {
                target: "http://push2his.eastmoney.com",
                changeOrigin: true,
                pathRewrite: { "^/api-kline": "" },
            },
            // 2. 分时图接口 (实时数据服务器，关键！)
            "/api-min": {
                target: "http://push2.eastmoney.com",
                changeOrigin: true,
                pathRewrite: { "^/api-min": "" },
            },
            // 3. 新浪接口 (用于获取股票名称)
            "/api-sina": {
                target: "http://hq.sinajs.cn",
                changeOrigin: true,
                pathRewrite: { "^/api-sina": "" },
                headers: { Referer: "http://finance.sina.com.cn" },
            },
            // 4. 新闻接口
            "/api-news": {
                target: "https://search-api-web.eastmoney.com",
                changeOrigin: true,
                pathRewrite: { "^/api-news": "" },
                headers: { Referer: "https://so.eastmoney.com/" },
            },
            // 5. 财联社/雪球代理（通过本地 proxy-server.js）
            "/api-cls": {
                target: "http://localhost:3001",
                changeOrigin: true,
                pathRewrite: { "^/api-cls/telegraph": "/cls/telegraph" },
            },
            "/api-xueqiu": {
                target: "http://localhost:3001",
                changeOrigin: true,
                pathRewrite: { "^/api-xueqiu": "/xueqiu" },
            },
        },
    },
});
