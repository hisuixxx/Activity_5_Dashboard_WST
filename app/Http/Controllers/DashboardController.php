<?php

namespace App\Http\Controllers;

use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $lastMonth = CarbonImmutable::now()->startOfMonth();
        $firstMonth = $lastMonth->subMonths(5);

        $dailySales = DB::table('orders')
            ->leftJoin('order_products', 'orders.id', '=', 'order_products.order_id')
            ->leftJoin('products', 'order_products.product_id', '=', 'products.id')
            ->whereBetween('orders.date', [
                $firstMonth->toDateString(),
                $lastMonth->endOfMonth()->toDateString(),
            ])
            ->select('orders.date')
            ->selectRaw('COUNT(DISTINCT orders.id) as order_count')
            ->selectRaw('COALESCE(SUM(order_products.quantity * products.price), 0) as revenue')
            ->groupBy('orders.date')
            ->orderBy('orders.date')
            ->get();

        $salesByMonth = [];

        foreach ($dailySales as $dailySale) {
            $month = CarbonImmutable::parse($dailySale->date)->format('Y-m');
            $salesByMonth[$month]['orders'] = ($salesByMonth[$month]['orders'] ?? 0)
                + (int) $dailySale->order_count;
            $salesByMonth[$month]['revenue'] = ($salesByMonth[$month]['revenue'] ?? 0)
                + (float) $dailySale->revenue;
        }

        $monthlySales = collect(range(0, 5))
            ->map(function (int $offset) use ($firstMonth, $salesByMonth): array {
                $month = $firstMonth->addMonths($offset);
                $sales = $salesByMonth[$month->format('Y-m')] ?? ['orders' => 0, 'revenue' => 0];

                return [
                    'month' => $month->format('M'),
                    'orders' => $sales['orders'],
                    'revenue' => round($sales['revenue'], 2),
                ];
            })
            ->all();

        $totals = DB::table('order_products')
            ->join('products', 'order_products.product_id', '=', 'products.id')
            ->selectRaw('COALESCE(SUM(order_products.quantity), 0) as units_sold')
            ->selectRaw('COALESCE(SUM(order_products.quantity * products.price), 0) as revenue')
            ->first();

        $categorySales = DB::table('categories')
            ->leftJoin('products', 'categories.id', '=', 'products.category_id')
            ->leftJoin('order_products', 'products.id', '=', 'order_products.product_id')
            ->select('categories.id', 'categories.name')
            ->selectRaw('COALESCE(SUM(order_products.quantity * products.price), 0) as revenue')
            ->groupBy('categories.id', 'categories.name')
            ->orderByDesc('revenue')
            ->get()
            ->map(fn (object $category): array => [
                'name' => $category->name,
                'revenue' => round((float) $category->revenue, 2),
            ])
            ->all();

        $topProducts = DB::table('products')
            ->join('order_products', 'products.id', '=', 'order_products.product_id')
            ->select('products.id', 'products.name')
            ->selectRaw('SUM(order_products.quantity) as units_sold')
            ->selectRaw('SUM(order_products.quantity * products.price) as revenue')
            ->groupBy('products.id', 'products.name')
            ->orderByDesc('revenue')
            ->limit(5)
            ->get()
            ->map(fn (object $product): array => [
                'name' => $product->name,
                'units_sold' => (int) $product->units_sold,
                'revenue' => round((float) $product->revenue, 2),
            ])
            ->all();

        $orderCount = DB::table('orders')->count();
        $revenue = round((float) $totals->revenue, 2);

        return response()->json([
            'summary' => [
                'products' => DB::table('products')->count(),
                'orders' => $orderCount,
                'customers' => DB::table('users')->count(),
                'units_sold' => (int) $totals->units_sold,
                'revenue' => $revenue,
                'average_order_value' => $orderCount > 0
                    ? round($revenue / $orderCount, 2)
                    : 0,
            ],
            'monthly_sales' => $monthlySales,
            'category_sales' => $categorySales,
            'top_products' => $topProducts,
        ]);
    }
}
