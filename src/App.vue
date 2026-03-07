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
html,
body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
}

/* Fonts (best-effort fallback if blocked) */
@import url("https://fonts.googleapis.com/css2?family=Rajdhani:wght@300;400;500;600;700&family=Share+Tech+Mono&display=swap");
</style>
