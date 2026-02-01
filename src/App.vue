<template>
  <StockTerminal/>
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
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden; /* 禁止 body 滚动 */
  background-color: #0f1216;
}

#app {
  width: 100%;
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}
</style>
