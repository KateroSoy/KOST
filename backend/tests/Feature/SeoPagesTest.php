<?php

namespace Tests\Feature;

use App\Models\Property;
use App\Models\Room;
use App\Models\User;
use App\Models\WebsiteConfig;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SeoPagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // Pages build absolute URLs from the request host; pin it regardless of APP_URL.
        \Illuminate\Support\Facades\URL::forceRootUrl('https://localhost');
    }

    private function listing(string $id, string $slug, bool $published = true, array $prop = []): User
    {
        $owner = User::create(['name' => 'Owner', 'phone' => '0816' . crc32($id), 'password' => bcrypt('secret123'), 'role' => 'owner', 'status' => 'active', 'plan' => 'pro', 'slug' => 'owner-' . $id]);
        Property::create(array_merge(['id' => $id, 'user_id' => $owner->id, 'name' => 'Graha <Asri> Kost', 'type' => 'Kost', 'slug' => $slug, 'city' => 'Balikpapan', 'address' => 'Jl. Mawar 1', 'description' => '', 'whatsapp' => '08123456789', 'facilities' => ['WiFi', 'AC']], $prop));
        Room::create(['id' => "$id-r1", 'user_id' => $owner->id, 'propertyId' => $id, 'number' => '01', 'status' => 'Kosong', 'type' => 'Studio', 'price' => 1500000, 'floor' => 1, 'size' => '3x3', 'facilities' => []]);
        WebsiteConfig::create(['user_id' => $owner->id, 'property_id' => $id, 'template_id' => 'align', 'subdomain' => $slug, 'headline' => 'Selamat datang', 'subheadline' => 'Kamar nyaman </script><b>x</b>', 'about_text' => 'Tentang kami', 'accent_color' => '#000', 'whatsapp_direct' => '08123456789', 'sections' => [], 'is_published' => $published, 'hero_image' => '/api/uploads/1/' . str_repeat('a', 24) . '.jpg', 'gallery' => []]);

        return $owner;
    }

    public function test_property_page_has_its_own_meta_tags_structured_data_and_content()
    {
        $this->listing('prop-seo', 'grahaasri');

        $res = $this->get('/p/grahaasri')->assertOk();
        $html = $res->getContent();

        $this->assertStringContainsString('<title>Graha &lt;Asri&gt; Kost — Kost di Balikpapan | BISNIESGO Living</title>', $html);
        $this->assertStringContainsString('<link rel="canonical" href="https://localhost/p/grahaasri" />', $html);
        $this->assertStringContainsString('content="https://localhost/api/uploads/1/' . str_repeat('a', 24) . '.jpg"', $html);
        $this->assertStringContainsString('"@type":"LodgingBusiness"', $html);
        $this->assertStringContainsString('"telephone":"+628123456789"', $html);
        $this->assertStringContainsString('<h1>Graha &lt;Asri&gt; Kost</h1>', $html);
        $this->assertStringContainsString('Studio 01 — Rp 1.500.000/bulan', $html);
        $this->assertSame(1, substr_count($html, '<title>'));
        // Owner-entered text must not be able to break out of the page.
        $this->assertStringNotContainsString('<b>x</b>', $html);
        // Stateless and cacheable: no session cookie.
        $this->assertEmpty($res->headers->getCookies());
        $this->assertStringContainsString('max-age=300', $res->headers->get('Cache-Control'));
    }

    public function test_property_id_url_points_its_canonical_at_the_slug_url()
    {
        $this->listing('prop-seo', 'grahaasri');

        $this->get('/p/prop-seo')->assertOk()
            ->assertSee('<link rel="canonical" href="https://localhost/p/grahaasri" />', false);
        $this->getJson('/api/public/properties/grahaasri')->assertOk()
            ->assertJsonPath('property.id', 'prop-seo')->assertJsonPath('slug', 'grahaasri');
        $this->getJson('/api/public/properties')->assertOk()->assertJsonPath('0.slug', 'grahaasri');
    }

    public function test_unpublished_or_unknown_property_is_404_and_noindex()
    {
        $this->listing('prop-draft', 'draft', false);

        foreach (['/p/draft', '/p/prop-draft', '/p/nope'] as $url) {
            $this->get($url)->assertNotFound()->assertSee('noindex', false)->assertDontSee('Graha', false);
        }
    }

    public function test_sitemap_directory_and_llms_list_only_published_properties()
    {
        $this->listing('prop-a', 'kost-a');
        $this->listing('prop-b', 'kost-b', false);

        $sitemap = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8')->getContent();
        $this->assertNotFalse(simplexml_load_string($sitemap));
        $this->assertStringContainsString('<loc>https://localhost/p/kost-a</loc>', $sitemap);
        $this->assertStringNotContainsString('kost-b', $sitemap);

        $this->get('/hunian')->assertOk()->assertSee('href="https://localhost/p/kost-a"', false)->assertDontSee('kost-b', false);
        $this->get('/llms.txt')->assertOk()->assertSee('(https://localhost/p/kost-a)', false)->assertDontSee('kost-b', false);
    }

    public function test_publishing_a_website_refreshes_the_cached_pages()
    {
        $owner = $this->listing('prop-c', 'kost-c', false);
        $this->get('/p/kost-c')->assertNotFound();

        $this->actingAs($owner, 'sanctum')->postJson('/api/website-configs', [
            'propertyId' => 'prop-c', 'templateId' => 'align', 'subdomain' => 'kost-c', 'headline' => 'H', 'subheadline' => 'S',
            'aboutText' => 'A', 'accentColor' => '#000', 'whatsappDirect' => '0812', 'sections' => [], 'isPublished' => true,
        ])->assertOk();

        $this->get('/p/kost-c')->assertOk();
    }

    public function test_owner_seo_fields_faq_and_city_page()
    {
        $owner = $this->listing('prop-d', 'kost-d');
        $this->actingAs($owner, 'sanctum')->postJson('/api/website-configs', [
            'propertyId' => 'prop-d', 'templateId' => 'align', 'subdomain' => 'kost-d', 'headline' => 'H', 'subheadline' => 'S',
            'aboutText' => 'A', 'accentColor' => '#000', 'whatsappDirect' => '08123456789', 'sections' => [], 'isPublished' => true,
            'seoTitle' => 'Kost Putri Balikpapan Dekat Kampus', 'seoDescription' => 'Kost putri AC dan WiFi.',
        ])->assertOk();
        $this->actingAs($owner, 'sanctum')->getJson('/api/website-configs')->assertJsonPath('0.seoTitle', 'Kost Putri Balikpapan Dekat Kampus');
        $this->app['auth']->forgetGuards();

        $html = $this->get('/p/kost-d')->assertOk()->getContent();
        $this->assertStringContainsString('<title>Kost Putri Balikpapan Dekat Kampus</title>', $html);
        $this->assertStringContainsString('<meta name="description" content="Kost putri AC dan WiFi." />', $html);
        $this->assertStringContainsString('"@type":"FAQPage"', $html);
        $this->assertStringContainsString('Harga sewa di Graha', $html);
        $this->assertStringContainsString('<meta name="geo.placename" content="Balikpapan" />', $html);
        $this->assertStringContainsString('href="https://localhost/hunian/balikpapan"', $html);

        $this->get('/hunian/balikpapan')->assertOk()
            ->assertSee('Kost, Coliving &amp; Hunian di Balikpapan', false)->assertSee('href="https://localhost/p/kost-d"', false);
        $this->get('/hunian/atlantis')->assertNotFound();
        $this->get('/sitemap.xml')->assertSee('<loc>https://localhost/hunian/balikpapan</loc>', false);
    }
}
