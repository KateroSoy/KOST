<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class UploadApiTest extends TestCase
{
    use RefreshDatabase;

    private function owner(string $phone = '081400000031'): User
    {
        return User::create(['name' => 'Owner', 'phone' => $phone, 'password' => bcrypt('secret123'), 'role' => 'owner', 'status' => 'active', 'plan' => 'basic', 'slug' => 'owner-' . $phone]);
    }

    public function test_owner_uploads_image_and_it_is_served_publicly()
    {
        Storage::fake('local');
        $user = $this->owner();

        // A real 1x1 PNG, so the test doesn't depend on the GD extension.
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
        $res = $this->actingAs($user, 'sanctum')
            ->post('/api/uploads', ['file' => UploadedFile::fake()->createWithContent('kamar.png', $png)], ['Accept' => 'application/json'])
            ->assertCreated();

        $url = $res->json('url');
        $this->assertMatchesRegularExpression('#^/api/uploads/' . $user->id . '/[a-z0-9]{24}\.png$#', $url);
        Storage::disk('local')->assertExists(substr($url, strlen('/api/')));

        $this->app['auth']->forgetGuards();
        $this->get($url)->assertOk()->assertHeader('Cache-Control');
    }

    public function test_upload_requires_auth_and_an_image()
    {
        Storage::fake('local');
        $this->postJson('/api/uploads', [])->assertUnauthorized();

        $this->actingAs($this->owner('081400000032'), 'sanctum')
            ->post('/api/uploads', ['file' => UploadedFile::fake()->create('evil.php', 10, 'application/x-php')], ['Accept' => 'application/json'])
            ->assertStatus(422);
    }

    public function test_missing_or_malformed_upload_path_is_404()
    {
        Storage::fake('local');
        $this->get('/api/uploads/1/' . str_repeat('a', 24) . '.jpg')->assertNotFound();
        $this->get('/api/uploads/1/..%2F..%2F.env')->assertNotFound();
    }

    public function test_room_rejects_non_http_image_urls()
    {
        $this->actingAs($this->owner('081400000033'), 'sanctum')
            ->postJson('/api/rooms', ['id' => 'room-x', 'number' => '01', 'images' => ['javascript:alert(1)']])
            ->assertStatus(422)->assertJsonValidationErrors('images.0');
    }
}
