<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMainAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user || !$user->isMainAdmin()) {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'غير مصرح لك بالوصول إلى هذه الصفحة'], 403);
            }

            return redirect()->route('dashboard')->with('error', 'هذه الصفحة متاحة للمسؤول الرئيسي فقط');
        }

        return $next($request);
    }
}
