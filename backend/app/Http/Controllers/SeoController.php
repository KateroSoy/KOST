<?php

namespace App\Http\Controllers;

use App\Models\Property;
use App\Models\WebsiteConfig;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Crawlable entry points for the public property websites.
 *
 * The app is a client-rendered SPA, so on its own every URL returns the same empty shell.
 * These routes serve that same shell with per-page <head> tags (title, description, canonical,
 * Open Graph, JSON-LD) and a plain-HTML copy of the content inside #root, which React replaces
 * once it boots. Search engines, AI crawlers and link-preview bots (WhatsApp, Facebook, X) that
 * do not run JavaScript get the real page.
 *
 * Output is cached (file/array store, never the database) so crawler bursts stay clear of the
 * shared-hosting MySQL connection cap. Owner edits call bust() to refresh immediately.
 */
class SeoController extends Controller
{
    private const BRAND = 'BISNIESGO Living';
    private const TTL = 300;
    private const VERSION_KEY = 'seo:version';

    /** Invalidate every cached page/sitemap; call after a property or website config changes. */
    public static function bust(): void
    {
        Cache::forever(self::VERSION_KEY, (string) microtime(true));
    }

    /**
     * Tell IndexNow (Bing, Yandex, Seznam, Naver — and the AI search products built on them)
     * that these paths changed, so they are recrawled within minutes instead of days.
     * Sent after the response, production only; failures are ignored.
     */
    public static function notifyIndexNow(array $paths): void
    {
        $key = config('services.indexnow.key');
        $host = parse_url((string) config('app.url'), PHP_URL_HOST);
        if (! $key || ! $host || ! app()->environment('production')) return;

        app()->terminating(function () use ($key, $host, $paths) {
            try {
                Http::timeout(4)->post('https://api.indexnow.org/indexnow', [
                    'host' => $host,
                    'key' => $key,
                    'keyLocation' => "https://$host/$key.txt",
                    'urlList' => array_map(fn ($p) => "https://$host/" . ltrim($p, '/'), $paths),
                ]);
            } catch (\Throwable) {
                // Best effort only.
            }
        });
    }

    private function cached(Request $request, string $key, \Closure $build): array
    {
        $version = Cache::get(self::VERSION_KEY, '0');
        return Cache::remember('seo:' . md5($version . '|' . $this->base($request) . '|' . $key), self::TTL, $build);
    }

    private function base(Request $request): string
    {
        return rtrim($request->getSchemeAndHttpHost(), '/');
    }

    private function respond(array $page, string $type)
    {
        return response($page['body'], $page['status'] ?? 200, [
            'Content-Type' => $type,
            'Cache-Control' => ($page['status'] ?? 200) === 200 ? 'public, max-age=' . self::TTL : 'no-cache',
        ]);
    }

    private function notFound(string $what): array
    {
        return ['status' => 404, 'body' => $this->shell([
            'title' => $what . ' tidak ditemukan | ' . self::BRAND,
            'description' => 'Halaman ini tidak tersedia.',
            'robots' => 'noindex, follow',
        ])];
    }

    /** GET /p/{key} — a property's public website, by slug or property id. */
    public function property(Request $request, string $key)
    {
        $base = $this->base($request);
        $page = $this->cached($request, 'p:' . $key, function () use ($key, $base) {
            $resolved = PublicController::resolvePublished($key);
            if (! $resolved) return $this->notFound('Properti');
            [$property, $config] = $resolved;
            return ['status' => 200, 'body' => $this->propertyPage($property, $config, $base)];
        });

        return $this->respond($page, 'text/html; charset=UTF-8');
    }

    /** GET /hunian and /hunian/{city} — crawlable directory linking to every published property. */
    public function directory(Request $request, ?string $city = null)
    {
        $base = $this->base($request);
        $page = $this->cached($request, 'hunian:' . $city, function () use ($base, $city) {
            $all = $this->published();
            $items = $city === null ? $all : $all->where('citySlug', $city)->values();
            if ($city !== null && $items->isEmpty()) return $this->notFound('Kota');

            $cityName = $city !== null ? $items->first()['city'] : null;
            $url = $base . '/hunian' . ($city !== null ? '/' . $city : '');
            $heading = $cityName ? "Kost, Coliving & Hunian di $cityName" : 'Daftar Kost, Coliving & Hunian';
            $description = $cityName
                ? "Daftar {$items->count()} kost, coliving, dan hunian sewa di $cityName. Bandingkan harga, fasilitas, dan ketersediaan kamar, lalu booking langsung ke pengelola."
                : 'Temukan kost, coliving, apartemen, dan villa yang dikelola dengan ' . self::BRAND
                    . '. Lihat ketersediaan kamar, harga, dan fasilitas, lalu booking langsung ke pengelola.';

            $list = $items->map(fn ($i) => '<li><a href="' . e($base . '/p/' . rawurlencode($i['slug'])) . '">' . e($i['name']) . '</a>'
                . ' — ' . e($this->tagline($i)) . '</li>')->implode('');
            $cities = $all->filter(fn ($i) => $i['citySlug'] !== '')->unique('citySlug')->sortBy('city');
            $cityLinks = $cities->map(fn ($i) => '<li><a href="' . e($base . '/hunian/' . $i['citySlug']) . '">Hunian di ' . e($i['city']) . '</a></li>')->implode('');

            return ['status' => 200, 'body' => $this->shell([
                'title' => $heading . ' | ' . self::BRAND,
                'description' => $description,
                'canonical' => $url,
                'place' => $cityName,
                'jsonLd' => [[
                    '@context' => 'https://schema.org',
                    '@type' => 'ItemList',
                    'name' => $heading,
                    'itemListElement' => $items->values()->map(fn ($i, $n) => [
                        '@type' => 'ListItem', 'position' => $n + 1, 'name' => $i['name'],
                        'url' => $base . '/p/' . rawurlencode($i['slug']),
                    ])->all(),
                ]],
                'content' => ($cityName ? '<p><a href="' . e($base . '/hunian') . '">Semua hunian</a> › ' . e($cityName) . '</p>' : '')
                    . '<h1>' . e($heading) . '</h1><p>' . e($description) . '</p>'
                    . ($list !== '' ? "<ul>$list</ul>" : '<p>Belum ada hunian yang dipublikasikan.</p>')
                    . ($cityLinks !== '' ? "<h2>Cari berdasarkan kota</h2><ul>$cityLinks</ul>" : ''),
            ])];
        });

        return $this->respond($page, 'text/html; charset=UTF-8');
    }

    /** GET /sitemap.xml */
    public function sitemap(Request $request)
    {
        $base = $this->base($request);
        $page = $this->cached($request, 'sitemap', function () use ($base) {
            $items = $this->published();
            $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n"
                . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' . "\n"
                . "  <url><loc>$base/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>\n"
                . "  <url><loc>$base/hunian</loc><changefreq>daily</changefreq><priority>0.8</priority></url>\n";
            foreach ($items->pluck('citySlug')->filter()->unique() as $citySlug) {
                $xml .= "  <url><loc>$base/hunian/$citySlug</loc><changefreq>daily</changefreq><priority>0.7</priority></url>\n";
            }
            foreach ($items as $i) {
                $xml .= '  <url><loc>' . e($base . '/p/' . rawurlencode($i['slug'])) . '</loc>'
                    . ($i['updated'] ? '<lastmod>' . $i['updated'] . '</lastmod>' : '')
                    . '<changefreq>weekly</changefreq><priority>0.9</priority>';
                foreach (array_slice($i['images'], 0, 10) as $img) {
                    $xml .= '<image:image><image:loc>' . e($this->absolute($img, $base)) . '</image:loc></image:image>';
                }
                $xml .= "</url>\n";
            }

            return ['status' => 200, 'body' => $xml . "</urlset>\n"];
        });

        return $this->respond($page, 'application/xml; charset=UTF-8');
    }

    /** GET /llms.txt — plain-language site summary for AI assistants (llmstxt.org). */
    public function llms(Request $request)
    {
        $base = $this->base($request);
        $page = $this->cached($request, 'llms', function () use ($base) {
            $out = '# ' . self::BRAND . "\n\n"
                . '> ' . self::BRAND . ' adalah platform manajemen properti untuk pemilik kost, coliving, apartemen, villa, dan guest house di Indonesia.'
                . " Setiap properti punya website publik dengan ketersediaan kamar, harga, fasilitas, dan booking langsung ke pengelola.\n\n"
                . "## Halaman utama\n\n"
                . "- [Beranda]($base/): fitur platform dan pencarian hunian\n"
                . "- [Daftar hunian]($base/hunian): semua properti yang dipublikasikan\n"
                . "- [Sitemap]($base/sitemap.xml)\n\n"
                . "## Hunian\n\n";
            foreach ($this->published() as $i) {
                $out .= '- [' . $i['name'] . "]($base/p/" . rawurlencode($i['slug']) . '): ' . $this->tagline($i) . "\n";
            }

            return ['status' => 200, 'body' => $out];
        });

        return $this->respond($page, 'text/plain; charset=UTF-8');
    }

    /** Published properties (config owner must match the property owner), newest edit first. */
    private function published()
    {
        $configs = WebsiteConfig::where('is_published', true)->orderByDesc('updated_at')->get();
        $properties = Property::whereIn('id', $configs->pluck('property_id'))->get()->keyBy('id');

        return $configs->map(function ($c) use ($properties) {
            $p = $properties[$c->property_id] ?? null;
            if (! $p || (int) $p->user_id !== (int) $c->user_id) return null;
            $city = trim((string) $p->city);
            return [
                'slug' => $c->subdomain,
                'name' => $p->name,
                'type' => $p->type,
                'city' => $city,
                'citySlug' => Str::slug($city),
                'priceMonth' => (int) $p->startPriceMonth,
                'summary' => $c->seo_description ?: $c->subheadline,
                'updated' => optional($c->updated_at)->toAtomString(),
                'images' => array_values(array_unique(array_filter(array_merge([$c->hero_image], $c->gallery ?? [])))),
            ];
        })->filter()->values();
    }

    private function tagline(array $i): string
    {
        return trim($i['type'] . ($i['city'] ? ' di ' . $i['city'] : '')
            . ($i['priceMonth'] > 0 ? ', mulai ' . $this->rupiah($i['priceMonth']) . '/bulan' : '')
            . ($i['summary'] ? '. ' . $i['summary'] : ''));
    }

    private function propertyPage(Property $property, WebsiteConfig $config, string $base): string
    {
        $rooms = PublicController::publicRooms($property);
        $url = $base . '/p/' . rawurlencode($config->subdomain);
        $name = $property->name;
        $type = $property->type;
        $where = trim((string) $property->city);
        $citySlug = Str::slug($where);
        $rawImages = array_values(array_unique(array_filter(array_merge(
            [$config->hero_image, $property->coverImage], $config->gallery ?? [], $property->images ?? []
        ))));
        $images = array_map(fn ($i) => $this->absolute($i, $base), $rawImages);

        $monthly = $rooms->map(fn ($r) => (int) ($r->pricePerMonth ?: $r->price))->filter()->min() ?: (int) $property->startPriceMonth;
        $daily = $rooms->map(fn ($r) => (int) $r->pricePerDay)->filter()->min() ?: (int) $property->startPriceDay;
        $price = $monthly > 0 ? 'mulai ' . $this->rupiah($monthly) . '/bulan' : ($daily > 0 ? 'mulai ' . $this->rupiah($daily) . '/malam' : '');

        $title = trim((string) $config->seo_title) !== ''
            ? trim($config->seo_title)
            : $name . ' — ' . $type . ($where ? ' di ' . $where : '') . ' | ' . self::BRAND;
        $description = trim((string) $config->seo_description) !== ''
            ? trim($config->seo_description)
            : Str::limit(trim(implode(' ', array_filter([
                $name . ' adalah ' . Str::lower($type) . ($where ? ' di ' . $where : '') . ($price ? ', ' . $price : '') . '.',
                $config->subheadline,
                $property->description ?: $config->about_text,
            ]))), 300, '…');

        $sections = array_values(array_filter($config->custom_sections ?? [], fn ($s) => ! empty($s['enabled'])));
        $facilities = array_values(array_filter($property->facilities ?? []));
        $phone = preg_replace('/\D+/', '', (string) ($config->whatsapp_direct ?: $property->whatsapp));
        if (str_starts_with($phone, '0')) $phone = '62' . substr($phone, 1);

        // Questions people (and AI assistants) actually ask, answered from the owner's own data.
        $faq = array_filter([
            $price ? ["Berapa harga sewa di $name?", "Harga sewa di $name $price."
                . ($monthly > 0 && $daily > 0 ? ' Sewa harian mulai ' . $this->rupiah($daily) . '/malam.' : '')] : null,
            ($property->address || $where) ? ["Di mana lokasi $name?", "$name berlokasi di "
                . implode(', ', array_unique(array_filter([$property->address, $where]))) . '.'] : null,
            $facilities ? ["Apa saja fasilitas di $name?", "Fasilitas $name meliputi " . implode(', ', $facilities) . '.'] : null,
            ["Apakah masih ada kamar kosong di $name?", $rooms->isNotEmpty()
                ? "Saat ini ada {$rooms->count()} kamar tersedia di $name. Ketersediaan diperbarui langsung oleh pengelola."
                : "Saat ini belum ada kamar kosong yang tercatat di $name. Hubungi pengelola untuk daftar tunggu."],
            ["Bagaimana cara booking kamar di $name?", "Pilih kamar di halaman ini lalu kirim permintaan booking"
                . ($phone ? ', atau hubungi pengelola langsung lewat WhatsApp di +' . $phone : '') . '.'],
            ($property->checkInTime && $property->checkOutTime) ? ["Jam berapa check-in dan check-out di $name?",
                "Check-in mulai pukul {$property->checkInTime} dan check-out paling lambat pukul {$property->checkOutTime}."] : null,
        ]);

        $lodging = array_filter([
            '@context' => 'https://schema.org',
            '@type' => 'LodgingBusiness',
            '@id' => $url . '#lodging',
            'name' => $name,
            'description' => $description,
            'url' => $url,
            'image' => $images,
            'telephone' => $phone ? '+' . $phone : null,
            'address' => array_filter([
                '@type' => 'PostalAddress',
                'streetAddress' => $property->address ?: null,
                'addressLocality' => $where ?: null,
                'addressCountry' => 'ID',
            ]),
            'priceRange' => $price ?: null,
            'checkinTime' => $property->checkInTime ?: null,
            'checkoutTime' => $property->checkOutTime ?: null,
            'amenityFeature' => array_map(fn ($f) => ['@type' => 'LocationFeatureSpecification', 'name' => $f, 'value' => true], $facilities),
            'makesOffer' => $rooms->take(30)->map(fn ($r) => array_filter([
                '@type' => 'Offer',
                'name' => trim($r->type . ' ' . $r->number),
                'price' => (int) ($r->pricePerMonth ?: $r->price) ?: ((int) $r->pricePerDay ?: null),
                'priceCurrency' => 'IDR',
                'availability' => 'https://schema.org/InStock',
                'url' => $url,
            ]))->values()->all(),
        ]);
        $crumbs = array_values(array_filter([
            ['name' => self::BRAND, 'item' => $base . '/'],
            ['name' => 'Hunian', 'item' => $base . '/hunian'],
            $citySlug !== '' ? ['name' => $where, 'item' => $base . '/hunian/' . $citySlug] : null,
            ['name' => $name, 'item' => $url],
        ]));
        $jsonLd = [$lodging, [
            '@context' => 'https://schema.org',
            '@type' => 'BreadcrumbList',
            'itemListElement' => array_map(fn ($c, $n) => ['@type' => 'ListItem', 'position' => $n + 1] + $c, $crumbs, array_keys($crumbs)),
        ]];
        if ($config->show_faq) {
            $jsonLd[] = [
                '@context' => 'https://schema.org',
                '@type' => 'FAQPage',
                'mainEntity' => array_values(array_map(fn ($qa) => [
                    '@type' => 'Question', 'name' => $qa[0],
                    'acceptedAnswer' => ['@type' => 'Answer', 'text' => $qa[1]],
                ], $faq)),
            ];
        }

        $html = '<p>' . implode(' › ', array_map(
            fn ($c) => $c['item'] === $url ? e($c['name']) : '<a href="' . e($c['item']) . '">' . e($c['name']) . '</a>',
            array_slice($crumbs, 1)
        )) . '</p>'
            . '<h1>' . e($name) . '</h1>'
            . '<p>' . e($type . ($where ? ' di ' . $where : '') . ($price ? ' · ' . $price : '')) . '</p>'
            . ($property->address ? '<p>Alamat: ' . e($property->address) . '</p>' : '')
            . '<h2>' . e($config->headline) . '</h2><p>' . e($config->subheadline) . '</p>'
            . '<p>' . nl2br(e($config->about_text)) . '</p>'
            . ($property->description ? '<p>' . nl2br(e($property->description)) . '</p>' : '');
        if ($facilities) {
            $html .= '<h2>Fasilitas</h2><ul>' . implode('', array_map(fn ($f) => '<li>' . e($f) . '</li>', $facilities)) . '</ul>';
        }
        if ($rooms->isNotEmpty()) {
            $html .= '<h2>Kamar tersedia</h2><ul>' . $rooms->take(30)->map(function ($r) {
                $m = (int) ($r->pricePerMonth ?: $r->price);
                $d = (int) $r->pricePerDay;
                return '<li>' . e(trim($r->type . ' ' . $r->number))
                    . ($m > 0 ? ' — ' . e($this->rupiah($m)) . '/bulan' : '')
                    . ($d > 0 ? ' — ' . e($this->rupiah($d)) . '/malam' : '') . '</li>';
            })->implode('') . '</ul>';
        }
        foreach ($sections as $s) {
            $html .= (! empty($s['title']) ? '<h2>' . e($s['title']) . '</h2>' : '')
                . (! empty($s['body']) ? '<p>' . nl2br(e($s['body'])) . '</p>' : '');
        }
        if ($images) {
            $html .= '<h2>Galeri foto</h2>' . implode('', array_map(
                fn ($src, $n) => '<img src="' . e($src) . '" alt="' . e($name . ' — foto ' . ($n + 1)) . '" loading="lazy" style="max-width:100%;height:auto;margin:0 0 12px;border-radius:12px">',
                array_slice($images, 0, 12), array_keys(array_slice($images, 0, 12))
            ));
        }
        if ($config->show_faq) {
            $html .= '<h2>Pertanyaan umum</h2>' . implode('', array_map(
                fn ($qa) => '<h3>' . e($qa[0]) . '</h3><p>' . e($qa[1]) . '</p>', $faq
            ));
        }
        if ($phone) {
            $html .= '<p><a href="https://wa.me/' . e($phone) . '">Hubungi pengelola via WhatsApp</a></p>';
        }

        return $this->shell([
            'title' => $title,
            'description' => $description,
            'canonical' => $url,
            'image' => $images[0] ?? null,
            'imageSize' => isset($rawImages[0]) ? $this->uploadSize($rawImages[0]) : null,
            'imageAlt' => $name . ($where ? ' di ' . $where : ''),
            'place' => $where ?: null,
            'jsonLd' => $jsonLd,
            'content' => $html,
        ]);
    }

    /** Pixel size of an owner upload, so link previews render the large card on first share. */
    private function uploadSize(string $url): ?array
    {
        if (! preg_match('#^/api/uploads/(\d+)/([a-z0-9]{24}\.(?:jpg|png|webp|gif))$#', $url, $m)) return null;
        $path = "uploads/{$m[1]}/{$m[2]}";
        if (! Storage::disk('local')->exists($path)) return null;
        $size = @getimagesize(Storage::disk('local')->path($path));

        return $size ? [$size[0], $size[1]] : null;
    }

    /** The built SPA index.html with its SEO tags swapped for this page's. */
    private function shell(array $page): string
    {
        $html = '';
        foreach ([public_path('index.html'), base_path('index.html')] as $file) {
            if (is_file($file)) { $html = file_get_contents($file); break; }
        }
        if ($html === '') {
            $html = '<!doctype html><html lang="id"><head><meta charset="UTF-8"></head><body><div id="root"></div></body></html>';
        }

        // Drop the landing page's own tags; this page supplies its own set below.
        $html = preg_replace([
            '#<title>.*?</title>\s*#is',
            '#<meta\s+name="(?:description|keywords|robots|twitter:[^"]*)"[^>]*>\s*#i',
            '#<meta\s+property="og:[^"]*"[^>]*>\s*#i',
            '#<link\s+rel="canonical"[^>]*>\s*#i',
            '#<script\s+type="application/ld\+json">.*?</script>\s*#is',
        ], '', $html);

        $image = $page['image'] ?? null;
        $head = '<title>' . e($page['title']) . "</title>\n"
            . '    <meta name="description" content="' . e($page['description']) . "\" />\n"
            . '    <meta name="robots" content="' . e($page['robots'] ?? 'index, follow, max-image-preview:large, max-snippet:-1') . "\" />\n";
        if (! empty($page['canonical'])) {
            $head .= '    <link rel="canonical" href="' . e($page['canonical']) . "\" />\n"
                . '    <meta property="og:url" content="' . e($page['canonical']) . "\" />\n";
        }
        if (! empty($page['place'])) {
            $head .= "    <meta name=\"geo.region\" content=\"ID\" />\n"
                . '    <meta name="geo.placename" content="' . e($page['place']) . "\" />\n";
        }
        $head .= "    <meta property=\"og:type\" content=\"website\" />\n"
            . '    <meta property="og:site_name" content="' . self::BRAND . "\" />\n"
            . "    <meta property=\"og:locale\" content=\"id_ID\" />\n"
            . '    <meta property="og:title" content="' . e($page['title']) . "\" />\n"
            . '    <meta property="og:description" content="' . e($page['description']) . "\" />\n"
            . '    <meta name="twitter:card" content="' . ($image ? 'summary_large_image' : 'summary') . "\" />\n"
            . '    <meta name="twitter:title" content="' . e($page['title']) . "\" />\n"
            . '    <meta name="twitter:description" content="' . e($page['description']) . "\" />\n";
        if ($image) {
            $head .= '    <meta property="og:image" content="' . e($image) . "\" />\n"
                . '    <meta name="twitter:image" content="' . e($image) . "\" />\n";
            if (! empty($page['imageSize'])) {
                $head .= '    <meta property="og:image:width" content="' . (int) $page['imageSize'][0] . "\" />\n"
                    . '    <meta property="og:image:height" content="' . (int) $page['imageSize'][1] . "\" />\n";
            }
            if (! empty($page['imageAlt'])) {
                $head .= '    <meta property="og:image:alt" content="' . e($page['imageAlt']) . "\" />\n";
            }
        }
        foreach ($page['jsonLd'] ?? [] as $ld) {
            // JSON_HEX_TAG keeps owner-entered text from closing the <script> element.
            $head .= '    <script type="application/ld+json">'
                . json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) . "</script>\n";
        }
        $html = preg_replace_callback('#</head>#i', fn () => '    ' . trim($head) . "\n  </head>", $html, 1);

        if (! empty($page['content'])) {
            $block = '<main style="max-width:760px;margin:0 auto;padding:32px 20px;font-family:\'Plus Jakarta Sans\',system-ui,sans-serif;line-height:1.6">'
                . $page['content'] . '</main>';
            $html = preg_replace_callback('#<div id="root">.*?</div>#is', fn () => '<div id="root">' . $block . '</div>', $html, 1);
        }

        return $html;
    }

    private function absolute(string $url, string $base): string
    {
        return preg_match('#^https?://#i', $url) ? $url : $base . '/' . ltrim($url, '/');
    }

    private function rupiah(int $amount): string
    {
        return 'Rp ' . number_format($amount, 0, ',', '.');
    }
}
