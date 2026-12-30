import { init, registerMap, use, type ECharts, type EChartsCoreOption } from 'echarts/core';
import { BarChart, LineChart, MapChart, PieChart, ScatterChart } from 'echarts/charts';
import {
	AriaComponent,
	DataZoomComponent,
	GridComponent,
	LegendComponent,
	MarkLineComponent,
	TooltipComponent
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

let registered = false;

export function ensureEChartsRegistered(): void {
	if (registered) return;
	use([
		LineChart,
		BarChart,
		PieChart,
		MapChart,
		ScatterChart,
		GridComponent,
		TooltipComponent,
		LegendComponent,
		DataZoomComponent,
		MarkLineComponent,
		AriaComponent,
		CanvasRenderer
	]);
	registered = true;
}

export { init, registerMap };
export type { ECharts, EChartsCoreOption };
