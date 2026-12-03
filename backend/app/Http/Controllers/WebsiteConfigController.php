<?php
namespace App\Http\Controllers;
use App\Models\WebsiteConfig;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class WebsiteConfigController extends Controller {
    // Uploaded (/api/uploads/...) or external http(s) images only — no data: or javascript: URLs.
    private const IMAGE_URL = ['string', 'max:2048', 'regex:#^(/api/uploads/|https?://)#i'];
    private const SECTION_LAYOUTS = 'image-left,image-right,image-top,text-only';

    /** Frontend WebsiteConfig shape; also used by the public property endpoint. */
    public static function serialize(WebsiteConfig $i): array {
        return [
            'propertyId' => $i->property_id,
            'templateId' => $i->template_id,
            'subdomain' => $i->subdomain,
            'customDomain' => $i->custom_domain,
            'headline' => $i->headline,
            'subheadline' => $i->subheadline,
            'aboutText' => $i->about_text,
            'accentColor' => $i->accent_color,
            'showAvailabilityWidget' => (bool) $i->show_availability_widget,
            'showReviews' => (bool) $i->show_reviews,
            'showFaq' => (bool) $i->show_faq,
            'whatsappDirect' => $i->whatsapp_direct,
            'sections' => $i->sections ?? [],
            'isPublished' => (bool) $i->is_published,
            'heroImage' => $i->hero_image,
            'gallery' => $i->gallery ?? [],
            'customSections' => $i->custom_sections ?? [],
            'seoTitle' => $i->seo_title,
            'seoDescription' => $i->seo_description,
        ];
    }

    public function index(Request $request) {
        $data = WebsiteConfig::where('user_id', $request->user()->id)->get();
        return response()->json($data->map(fn ($i) => self::serialize($i)));
    }
    public function store(Request $request) {
        $data = $request->validate([
            'propertyId' => 'required|string',
            'templateId' => 'required|string',
            'subdomain' => 'required|string',
            'customDomain' => 'nullable|string',
            'headline' => 'required|string',
            'subheadline' => 'required|string',
            'aboutText' => 'required|string',
            'accentColor' => 'required|string',
            'showAvailabilityWidget' => 'sometimes|boolean',
            'showReviews' => 'sometimes|boolean',
            'showFaq' => 'sometimes|boolean',
            'whatsappDirect' => 'required|string',
            'sections' => 'sometimes|array',
            'isPublished' => 'sometimes|boolean',
            'heroImage' => array_merge(['nullable'], self::IMAGE_URL),
            'gallery' => 'sometimes|nullable|array|max:24',
            'gallery.*' => self::IMAGE_URL,
            'seoTitle' => 'sometimes|nullable|string|max:120',
            'seoDescription' => 'sometimes|nullable|string|max:320',
            'customSections' => 'sometimes|nullable|array|max:12',
            'customSections.*.id' => 'required|string|max:64',
            'customSections.*.title' => 'nullable|string|max:191',
            'customSections.*.body' => 'nullable|string|max:5000',
            'customSections.*.image' => array_merge(['nullable'], self::IMAGE_URL),
            'customSections.*.layout' => 'required|in:' . self::SECTION_LAYOUTS,
            'customSections.*.enabled' => 'required|boolean',
            'customSections.*.buttonLabel' => 'nullable|string|max:60',
            'customSections.*.buttonUrl' => ['nullable', 'string', 'max:2048', 'regex:#^(https?://|mailto:|tel:|\#)#i'],
        ]);
        $userId = $request->user()->id;
        // Rows other than the one being upserted — subdomain/custom_domain are globally unique.
        $others = fn () => WebsiteConfig::where(fn ($q) => $q->where('user_id', '!=', $userId)->orWhere('property_id', '!=', $data['propertyId']));

        if (!empty($data['customDomain']) && $others()->where('custom_domain', $data['customDomain'])->exists()) {
            throw ValidationException::withMessages(['customDomain' => 'Domain ini sudah dipakai properti lain.']);
        }

        $base = $data['subdomain'];
        $subdomain = $base;
        for ($n = 1; $others()->where('subdomain', $subdomain)->exists(); $n++) {
            $subdomain = $base . '-' . $n;
        }

        $customSections = array_map(fn ($s) => [
            'id' => $s['id'],
            'title' => $s['title'] ?? '',
            'body' => $s['body'] ?? '',
            'image' => $s['image'] ?? null,
            'layout' => $s['layout'],
            'enabled' => (bool) $s['enabled'],
            'buttonLabel' => $s['buttonLabel'] ?? null,
            'buttonUrl' => $s['buttonUrl'] ?? null,
        ], $data['customSections'] ?? []);

        WebsiteConfig::updateOrCreate(
            ['user_id' => $userId, 'property_id' => $data['propertyId']],
            [
                'template_id' => $data['templateId'],
                'subdomain' => $subdomain,
                'custom_domain' => $data['customDomain'] ?? null,
                'headline' => $data['headline'],
                'subheadline' => $data['subheadline'],
                'about_text' => $data['aboutText'],
                'accent_color' => $data['accentColor'],
                'show_availability_widget' => $data['showAvailabilityWidget'] ?? true,
                'show_reviews' => $data['showReviews'] ?? true,
                'show_faq' => $data['showFaq'] ?? true,
                'whatsapp_direct' => $data['whatsappDirect'],
                'sections' => $data['sections'] ?? [],
                'is_published' => $data['isPublished'] ?? true,
                'hero_image' => $data['heroImage'] ?? null,
                'gallery' => array_values($data['gallery'] ?? []),
                'custom_sections' => $customSections,
                'seo_title' => $data['seoTitle'] ?? null,
                'seo_description' => $data['seoDescription'] ?? null,
            ]
        );
        SeoController::bust();
        if ($data['isPublished'] ?? true) {
            SeoController::notifyIndexNow(['p/' . $subdomain, 'hunian', 'sitemap.xml']);
        }
        return response()->json(['success' => true, 'subdomain' => $subdomain]);
    }
    public function destroy(Request $request, $propertyId) {
        WebsiteConfig::where('user_id', $request->user()->id)->where('property_id', $propertyId)->delete();
        SeoController::bust();
        return response()->json(['ok' => true]);
    }
}
