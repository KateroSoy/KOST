<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OnboardingTourApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_account_has_not_completed_the_tour()
    {
        $this->postJson('/api/auth/register', [
            'phone' => '081200000071', 'password' => 'secret123', 'name' => 'Baru', 'kostName' => 'Kost Baru',
        ])->assertCreated()->assertJsonPath('user.tourCompletedAt', null);
    }

    public function test_completing_the_tour_is_remembered_and_idempotent()
    {
        $user = User::create(['name' => 'Owner', 'phone' => '081200000072', 'password' => bcrypt('secret123'), 'role' => 'owner', 'status' => 'active', 'plan' => 'basic', 'slug' => 'owner-tour']);

        $first = $this->actingAs($user, 'sanctum')->postJson('/api/auth/tour-complete')->assertOk()->json('tourCompletedAt');
        $this->assertNotNull($first);

        $this->travel(1)->hours();
        $second = $this->actingAs($user->fresh(), 'sanctum')->postJson('/api/auth/tour-complete')->assertOk()->json('tourCompletedAt');
        $this->assertSame($first, $second);

        $this->actingAs($user->fresh(), 'sanctum')->getJson('/api/auth/me')->assertJsonPath('tourCompletedAt', $first);
    }

    public function test_tour_endpoint_requires_auth()
    {
        $this->postJson('/api/auth/tour-complete')->assertUnauthorized();
    }
}
