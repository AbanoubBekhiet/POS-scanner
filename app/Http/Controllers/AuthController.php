<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use App\Models\User;
use App\Models\Setting;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    public function loginPage(){
        if (!User::where('role', 'admin')->exists()) {
            return redirect()->route('auth.register');
        }
        return Inertia::render('auth/login');
    }
    
    public function login(Request $request){
        $request->validate([
            'phone'    => 'nullable|string|max:50',
            'password' => 'required|string',
        ]);

        $identifier = trim((string) $request->input('phone', ''));

        if ($identifier !== '') {
            $user = User::whereIn('role', ['admin', 'sub_admin'])
                ->where(function ($q) use ($identifier) {
                    $q->where('phone', $identifier)
                      ->orWhere('email', $identifier);
                })
                ->first();
        } else {
            $user = User::where('role', 'admin')->first();
        }

        if ($user && Hash::check($request->password, $user->password)) {
            if (!$user->is_active) {
                return redirect()->route('login')
                    ->withInput($request->only('phone'))
                    ->with('error', 'هذا الحساب غير فعال حالياً، يرجى مراجعة المسؤول الرئيسي');
            }

            Auth::login($user);
            $request->session()->regenerate();
            return redirect()->route('dashboard')->with('success', 'تم تسجيل الدخول بنجاح');
        }

        return redirect()->route('login')
            ->withInput($request->only('phone'))
            ->with('error', $identifier !== '' ? 'رقم الهاتف أو كلمة المرور غير صحيحة' : 'كلمة المرور غير صحيحة');
    }

    public function logout(Request $request){
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        return redirect()->route('login')->with('success', 'تم تسجيل الخروج بنجاح');
    }

    public function registerPage()
    {
        if (User::where('role', 'admin')->exists()) {
            return redirect()->route('login');
        }
        return Inertia::render('auth/register');
    }

    public function register(Request $request)
    {
        if (User::where('role', 'admin')->exists()) {
            return redirect()->route('login');
        }

        $request->validate([
            'store_name'   => 'required|string|max:100',
            'phone'        => 'required|string|max:20',
            'phone2'       => 'nullable|string|max:20',
            'receipt_logo' => 'nullable|image|mimes:png,jpg,jpeg,gif,svg|max:2048',
            'name'         => 'required|string|max:100',
            'email'        => 'required|string|email|max:150|unique:users',
            'password'     => 'required|string|min:6|confirmed',
        ]);

        // Create Admin User
        $user = User::create([
            'name'     => $request->name,
            'email'    => $request->email,
            'password' => Hash::make($request->password),
            'role'     => 'admin',
        ]);

        // Store business info in settings table
        Setting::set('receipt_name', $request->store_name);
        Setting::set('phone1', $request->phone);
        if ($request->phone2) {
            Setting::set('phone2', $request->phone2);
        }

        if ($request->hasFile('receipt_logo')) {
            $path = $request->file('receipt_logo')->store('settings', 'public');
            Setting::set('receipt_logo', $path);
        }

        // Authenticate the user
        Auth::login($user);

        return redirect()->route('dashboard')->with('success', 'تم تهيئة النظام وتسجيل حساب المسؤول بنجاح!');
    }
    
    public function resetPasswordPage(){
        return Inertia::render('auth/reset_password');
    }

    public function resetPassword(Request $request){
        $request->validate([
            'email' => 'required|email',
        ]);
        $user = User::where('email', $request->email)->first();
        if(!$user){
            return redirect()->route('reset-password')->with('error', 'البريد الالكتروني غير موجود');
        }
        
        $token = strval(rand(100000, 999999));
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $request->email],
            [
                'token' => $token,
                'created_at' => now(),
            ]
        );
        
        // Send OTP email — مع حماية من أخطاء الشبكة أو SMTP
        try {
            \Illuminate\Support\Facades\Mail::send([], [], function ($message) use ($user, $token) {
                $message->to($user->email)
                        ->subject('رمز التحقق لإعادة تعيين كلمة المرور')
                        ->html("
                            <div style='direction: rtl; text-align: right; font-family: sans-serif; padding: 20px; border: 1px solid #EAE8E2; border-radius: 12px; max-width: 500px; margin: auto;'>
                                <h2 style='color: #2E5A44;'>إعادة تعيين كلمة المرور</h2>
                                <p style='color: #5C5950;'>لقد طلبت رمز تحقق لإعادة تعيين كلمة المرور الخاصة بك. يرجى استخدام الرمز التالي لإتمام العملية:</p>
                                <div style='text-align: center; margin: 30px 0;'>
                                    <span style='background-color: #FAF9F6; border: 2px dashed #ADCBBB; color: #2E5A44; font-size: 24px; font-weight: bold; padding: 10px 25px; letter-spacing: 5px; border-radius: 8px;'>{$token}</span>
                                </div>
                                <p style='color: #9A978F; font-size: 12px;'>إذا لم تطلب هذا الرمز، يمكنك تجاهل هذا البريد الإلكتروني بأمان.</p>
                            </div>
                        ");
            });

            return redirect()->route('verify-reset-code')->with('success', 'تم إرسال رمز التحقق إلى بريدك الالكتروني بنجاح.');

        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error('Password reset email failed: ' . $e->getMessage());

            // لو فشل إرسال الإيميل، نعرض الكود مباشرة على الشاشة
            return redirect()->route('verify-reset-code')->with([
                'success'       => 'تعذّر إرسال البريد الإلكتروني. رمز التحقق الخاص بك هو:',
                'inline_token'  => $token,
                'mail_error'    => true,
            ]);
        }
    }

    public function verifyResetCodePage(Request $request){
        return Inertia::render('auth/verify_reset_code');
    }
    
    public function verifyResetCode(Request $request){
        $request->validate([
            'code' => 'required',
            'password' => 'required|string|min:6|confirmed',
        ]);
        
        $reset = DB::table('password_reset_tokens')->where('token', $request->code)->first();
        if(!$reset){
            return redirect()->route('verify-reset-code')->with('error', 'رمز التحقق غير صحيح');
        }
        
        $user = User::where('email', $reset->email)->first();
        if($user){
            $user->password = Hash::make($request->password);
            $user->save();
        }
        
        DB::table('password_reset_tokens')->where('token', $request->code)->delete();
        
        return redirect()->route('login')->with('success', 'تم تغيير كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.');
    }

    public function profilePage(Request $request)
    {
        $user = $request->user();

        return Inertia::render('profile/Index', [
            'profile' => [
                'id'         => $user->id,
                'name'       => $user->name,
                'email'      => $user->email ?? '',
                'phone'      => $user->phone ?? '',
                'role'       => $user->role,
                'created_at' => $user->created_at?->format('Y-m-d') ?? '—',
            ],
        ]);
    }

    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $rules = [
            'name'  => ['required', 'string', 'max:100'],
            'email' => [
                Rule::requiredIf($user->isMainAdmin()),
                'nullable',
                'string',
                'email',
                'max:150',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'phone' => [
                Rule::requiredIf($user->isSubAdmin()),
                'nullable',
                'string',
                'max:30',
                Rule::unique('users', 'phone')->ignore($user->id),
            ],
        ];

        if ($request->filled('password')) {
            $rules['current_password'] = ['required', 'string'];
            $rules['password'] = ['required', 'string', 'min:6', 'confirmed'];
        }

        $validated = $request->validate($rules, [
            'name.required'             => 'يرجى إدخال الاسم',
            'name.max'                  => 'الاسم يجب ألا يتجاوز 100 حرف',
            'email.required'            => 'يرجى إدخال البريد الإلكتروني',
            'email.email'               => 'صيغة البريد الإلكتروني غير صحيحة',
            'email.unique'              => 'البريد الإلكتروني مسجل مسبقاً',
            'phone.required'            => 'يرجى إدخال رقم الهاتف',
            'phone.unique'              => 'رقم الهاتف هذا مسجل مسبقاً',
            'current_password.required' => 'يرجى إدخال كلمة المرور الحالية',
            'password.required'         => 'يرجى إدخال كلمة المرور الجديدة',
            'password.min'              => 'كلمة المرور يجب أن تكون 6 أحرف على الأقل',
            'password.confirmed'        => 'تأكيد كلمة المرور غير مطابق',
        ]);

        if ($request->filled('password') && !Hash::check($request->current_password, $user->password)) {
            return redirect()->back()
                ->withErrors(['current_password' => 'كلمة المرور الحالية غير صحيحة'])
                ->with('error', 'كلمة المرور الحالية غير صحيحة');
        }

        $user->name = trim($validated['name']);
        $user->email = $request->filled('email') ? strtolower(trim($validated['email'])) : null;
        $user->phone = $request->filled('phone') ? trim($validated['phone']) : null;

        if ($request->filled('password')) {
            $user->setPlainPassword($request->password);
        }

        $user->save();

        return redirect()->back()->with('success', 'تم تحديث بيانات الملف الشخصي بنجاح');
    }
}
