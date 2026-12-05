<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveAccount
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->isSubAdmin() && !$user->is_active) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            if ($request->expectsJson()) {
                return response()->json(['message' => 'تم إيقاف هذا الحساب من قِبل المسؤول الرئيسي'], 403);
            }

            return redirect()->route('login')->with('error', 'تم إيقاف هذا الحساب من قِبل المسؤول الرئيسي');
        }

        return $next($request);
    }
}
