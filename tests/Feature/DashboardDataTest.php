<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\OrderProduct;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_returns_metrics_and_chart_data_from_orders(): void
    {
        $category = Category::factory()->create(['name' => 'Bread']);
        $product = Product::factory()
            ->for($category)
            ->create(['name' => 'Sourdough', 'price' => 12.50]);
        $user = User::factory()->create();
        $order = Order::factory()
            ->for($user)
            ->create(['date' => now()->toDateString()]);

        OrderProduct::factory()
            ->for($order)
            ->for($product)
            ->create(['quantity' => 2]);

        $response = $this->getJson('/api/dashboard');

        $response->assertOk()
            ->assertJsonPath('summary.products', 1)
            ->assertJsonPath('summary.orders', 1)
            ->assertJsonPath('summary.customers', 1)
            ->assertJsonPath('summary.units_sold', 2)
            ->assertJsonPath('summary.revenue', 25)
            ->assertJsonPath('category_sales.0.name', 'Bread')
            ->assertJsonPath('category_sales.0.revenue', 25)
            ->assertJsonPath('top_products.0.name', 'Sourdough')
            ->assertJsonPath('top_products.0.units_sold', 2)
            ->assertJsonPath('top_products.0.revenue', 25);
    }
}
