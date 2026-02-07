import * as echarts from "echarts";

/**
 * ChartController
 *
 * 专门用于管理 ECharts 实例的纯 JS 类。
 * 设计目标：完全脱离 Vue 响应式系统，防止 Proxy 干扰导致内部状态损坏。
 * 提供稳健的防御性编程接口。
 */
export class ChartController {
    constructor(domElement, theme = "dark") {
        if (!domElement) throw new Error("DOM element is required");

        // 显式标记为非响应式 (虽然在类中私有属性通常也是安全的，但双重保险)
        this._chart = echarts.init(domElement, theme, {
            renderer: "canvas",
            useDirtyRect: true, // 性能优化
        });

        this._currentOption = null;
        this._isDisposed = false;

        // 绑定 resize 监听
        this._resizeObserver = new ResizeObserver(() => {
            if (this._chart && !this._isDisposed) {
                this._chart.resize();
            }
        });
        this._resizeObserver.observe(domElement);
    }

    /**
     * 安全地设置配置项
     * 包含对常见 ECharts 崩溃场景的防御
     */
    setOption(option, notMerge = true) {
        if (this._isDisposed || !this._chart) return;

        try {
            // 1. 防御：在更新前取消所有高亮状态 (解决 hoverState race condition)
            // 这是一个已知的 ECharts 5.x/6.x hack
            try {
                this._chart.dispatchAction({ type: "downplay" });
                this._chart.dispatchAction({ type: "hideTip" });
            } catch (e) {
                /* ignore silently */
            }

            // 2. 强制配置：禁用动画以提高高频更新的稳定性
            const safeOption = {
                ...option,
                animation: false, // 实时数据强建议禁用动画
                hoverLayerThreshold: Infinity, // 优化 hover 性能
            };

            // 3. 同步执行更新
            this._chart.setOption(safeOption, {
                notMerge: notMerge,
                lazyUpdate: false, // 立即更新
                silent: false,
            });

            this._currentOption = safeOption;
        } catch (error) {
            console.error("[ChartController] Render Error:", error);
            // 发生错误时，尝试重置图表
            this.recover();
        }
    }

    /**
     * 错误恢复机制
     */
    recover() {
        if (this._chart && !this._isDisposed) {
            this._chart.clear();
            if (this._currentOption) {
                try {
                    this._chart.setOption(this._currentOption);
                } catch (e) {
                    console.error("Recovery failed");
                }
            }
        }
    }

    resize() {
        if (this._chart && !this._isDisposed) this._chart.resize();
    }

    dispose() {
        this._isDisposed = true;

        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }

        if (this._chart) {
            this._chart.dispose();
            this._chart = null;
        }
    }

    getInstance() {
        return this._chart;
    }
}
