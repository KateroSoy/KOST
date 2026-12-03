<?php

use App\Http\Controllers\SeoController;
use Illuminate\Support\Facades\Route;

// Crawlable pages: the SPA shell with per-page SEO tags and content (see SeoController).
// Stateless — no session/cookies — so responses stay cacheable.
Route::withoutMiddleware('web')->group(function () {
    Route::get('/p/{key}', [SeoController::class, 'property'])->where('key', '[A-Za-z0-9._-]+');
    Route::get('/hunian', [SeoController::class, 'directory']);
    Route::get('/hunian/{city}', [SeoController::class, 'directory'])->where('city', '[a-z0-9-]+');
    Route::get('/sitemap.xml', [SeoController::class, 'sitemap']);
    Route::get('/llms.txt', [SeoController::class, 'llms']);
});

Route::get('/{any?}', function () {
    return file_get_contents(public_path('index.html'));
})->where('any', '^(?!api).*$');
