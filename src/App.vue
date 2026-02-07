<template>
    <StockTerminal />
</template>
<script>
import StockTerminal from './components/StockTerminal.vue'

export default {
    name: 'App',
    components: {
        StockTerminal
    }
}
</script>

<style>
/* 必须加！强制去除浏览器默认边距和滚动条 */
html,
body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden; /* 禁止 body 滚动 */
    background-color: #05080a; /* Sci-Fi Deep Black */
    color: #a0a0a0;
}

#app {
    width: 100%;
    height: 100%;
    font-family: "Rajdhani", "Segoe UI", "Roboto", "Helvetica Neue", Arial,
        sans-serif;
    background: linear-gradient(
            rgba(18, 16, 16, 0) 50%,
            rgba(0, 0, 0, 0.25) 50%
        ),
        linear-gradient(
            90deg,
            rgba(255, 0, 0, 0.06),
            rgba(0, 255, 0, 0.02),
            rgba(0, 0, 255, 0.06)
        );
    background-size: 100% 2px, 3px 100%;
    pointer-events: none; /* 让背景点击穿透 */
}
#app > * {
    pointer-events: auto; /* 恢复子元素交互 */
}

/* 引入 Google Fonts (如果环境允许，如果不允许会自动回退) */
@import url("https://fonts.googleapis.com/css2?family=Rajdhani:wght@300;400;500;600;700&family=Share+Tech+Mono&display=swap");
</style>
