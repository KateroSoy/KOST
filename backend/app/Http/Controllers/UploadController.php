<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Owner image uploads (room photos, website hero/gallery/section images).
 *
 * Files are served back through /api/uploads/... rather than a public/storage symlink:
 * production is a flat upload to Hostinger where only /api/* reaches Laravel, so this
 * works the same locally and in prod without extra server setup. Serving never touches
 * the database, which keeps it clear of the shared-hosting MySQL connection cap.
 */
class UploadController extends Controller
{
    private const DIR = 'uploads';

    public function store(Request $request)
    {
        $request->validate([
            'file' => 'required|file|mimes:jpg,jpeg,png,webp,gif|max:5120',
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->guessExtension() ?: $file->getClientOriginalExtension());
        if ($ext === 'jpeg') $ext = 'jpg';
        $name = Str::lower(Str::random(24)) . '.' . $ext;
        $userId = (string) $request->user()->id;

        Storage::disk('local')->putFileAs(self::DIR . '/' . $userId, $file, $name);

        return response()->json(['url' => "/api/uploads/{$userId}/{$name}"], 201);
    }

    public function show(string $user, string $file)
    {
        // Route constraints already restrict both segments; re-check before touching the disk.
        if (! ctype_digit($user) || ! preg_match('/^[a-z0-9]{24}\.(jpg|png|webp|gif)$/', $file)) {
            abort(404);
        }
        $path = self::DIR . "/{$user}/{$file}";
        if (! Storage::disk('local')->exists($path)) {
            abort(404);
        }

        return response()->file(Storage::disk('local')->path($path), [
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }
}
