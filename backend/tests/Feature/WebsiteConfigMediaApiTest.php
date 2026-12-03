<?php

namespace Tests\Feature;

use App\Models\Property;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WebsiteConfigMediaApiTest extends TestCase
{
    use RefreshDatabase;

    private function owner(string $phone): User
    {
        return User::create(['name' => 'Owner', 'phone' => $phone, 'password' => bcrypt('secret123'), 'role' => 'owner', 'status' => 'active', 'plan' => 'pro', 'expires_at' => now()->addDays(7), 'slug' => 'owner-' . $phone]);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'propertyId' => 'prop-m', 'templateId' => 'align', 'subdomain' => 'media',
            'headline' => 'H', 'subheadline' => 'S', 'aboutText' => 'A',
            'accentColor' => '#173B30', 'whatsappDirect' => '0812', 'sections' => [], 'isPublished' => true,
            'heroImage' => '/api/uploads/1/' . str_repeat('a', 24) . '.jpg',
            'gallery' => ['https://example.com/a.jpg', '/api/uploads/1/' . str_repeat('b', 24) . '.png'],
            'customSections' => [
                ['id' => 'cs-1', 'title' => 'Tentang Kami', 'body' => 'Halo', 'image' => null, 'layout' => 'image-left', 'enabled' => true],
                ['id' => 'cs-2', 'title' => 'Draf', 'body' => 'Rahasia', 'layout' => 'text-only', 'enabled' => false],
            ],
        ], $overrides);
    }

    public function test_media_fields_round_trip_and_hidden_sections_stay_private()
    {
        $user = $this->owner('081400000041');
        Property::create(['id' => 'prop-m', 'user_id' => $user->id, 'name' => 'Media House', 'type' => 'Kost', 'slug' => 'media', 'address' => 'Jl', 'city' => 'Bandung', 'description' => '', 'whatsapp' => '0812', 'ownerName' => 'Owner']);

        $this->actingAs($user, 'sanctum')->postJson('/api/website-configs', $this->payload())->assertOk();

        $mine = $this->actingAs($user, 'sanctum')->getJson('/api/website-configs')->assertOk()->json('0');
        $this->assertSame($this->payload()['heroImage'], $mine['heroImage']);
        $this->assertCount(2, $mine['gallery']);
        $this->assertCount(2, $mine['customSections']);

        $this->app['auth']->forgetGuards();
        $public = $this->getJson('/api/public/properties/prop-m')->assertOk()->json('websiteConfig');
        $this->assertSame(['cs-1'], array_column($public['customSections'], 'id'));
        $this->assertArrayNotHasKey('subdomain', $public);

        $this->getJson('/api/public/properties')->assertOk()->assertJsonPath('0.coverImage', $this->payload()['heroImage']);
    }

    public function test_unsafe_image_and_button_urls_are_rejected()
    {
        $user = $this->owner('081400000042');
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/website-configs', $this->payload(['heroImage' => 'data:image/png;base64,AAAA']))
            ->assertStatus(422)->assertJsonValidationErrors('heroImage');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/website-configs', $this->payload(['customSections' => [
                ['id' => 'x', 'layout' => 'text-only', 'enabled' => true, 'buttonUrl' => 'javascript:alert(1)'],
            ]]))
            ->assertStatus(422)->assertJsonValidationErrors('customSections.0.buttonUrl');
    }

    public function test_existing_clients_without_media_fields_still_save()
    {
        $payload = $this->payload();
        unset($payload['heroImage'], $payload['gallery'], $payload['customSections']);
        $this->actingAs($this->owner('081400000043'), 'sanctum')
            ->postJson('/api/website-configs', $payload)->assertOk();
    }
}
