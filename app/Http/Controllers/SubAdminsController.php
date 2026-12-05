<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;

class SubAdminsController extends Controller
{
    public function index()
    {
        $subAdmins = User::where('role', 'sub_admin')
            ->latest()
            ->get()
            ->map(fn (User $u) => [
                'id'             => $u->id,
                'name'           => $u->name,
                'phone'          => $u->phone,
                'plain_password' => $u->getPlainPassword(),
                'is_active'      => (bool) $u->is_active,
                'created_at'     => $u->created_at?->format('Y-m-d'),
            ]);

        return Inertia::render('sub-admins/Index', [
            'subAdmins' => $subAdmins,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name'      => 'required|string|max:100',
            'phone'     => 'required|string|max:30|unique:users,phone',
            'password'  => 'required|string|min:4|max:100',
            'is_active' => 'nullable|boolean',
        ], [
            'name.required'     => 'يرجى إدخال اسم المسؤول الفرعي',
            'phone.required'    => 'يرجى إدخال رقم الهاتف (اسم المستخدم)',
            'phone.unique'      => 'رقم الهاتف هذا مسجل مسبقاً',
            'password.required' => 'يرجى إدخال كلمة المرور',
            'password.min'      => 'كلمة المرور يجب أن تكون 4 أحرف على الأقل',
        ]);

        $user = new User([
            'name'      => trim($validated['name']),
            'phone'     => trim($validated['phone']),
            'role'      => 'sub_admin',
            'is_active' => $request->has('is_active') ? $request->boolean('is_active') : true,
        ]);
        $user->setPlainPassword($validated['password']);
        $user->save();

        return redirect()->back()->with('success', 'تم إضافة المسؤول الفرعي بنجاح');
    }

    public function update(Request $request, User $subAdmin)
    {
        if (!$subAdmin->isSubAdmin()) {
            abort(404);
        }

        $validated = $request->validate([
            'name'      => 'required|string|max:100',
            'phone'     => 'required|string|max:30|unique:users,phone,' . $subAdmin->id,
            'password'  => 'nullable|string|min:4|max:100',
            'is_active' => 'nullable|boolean',
        ], [
            'name.required'  => 'يرجى إدخال اسم المسؤول الفرعي',
            'phone.required' => 'يرجى إدخال رقم الهاتف (اسم المستخدم)',
            'phone.unique'   => 'رقم الهاتف هذا مسجل مسبقاً',
            'password.min'   => 'كلمة المرور يجب أن تكون 4 أحرف على الأقل',
        ]);

        $subAdmin->name  = trim($validated['name']);
        $subAdmin->phone = trim($validated['phone']);
        if ($request->has('is_active')) {
            $subAdmin->is_active = $request->boolean('is_active');
        }
        if ($request->filled('password')) {
            $subAdmin->setPlainPassword($validated['password']);
        }
        $subAdmin->save();

        return redirect()->back()->with('success', 'تم تحديث بيانات المسؤول الفرعي بنجاح');
    }

    public function toggleStatus(User $subAdmin)
    {
        if (!$subAdmin->isSubAdmin()) {
            abort(404);
        }

        $subAdmin->is_active = !$subAdmin->is_active;
        $subAdmin->save();

        $msg = $subAdmin->is_active
            ? "تم تفعيل حساب {$subAdmin->name}"
            : "تم إيقاف حساب {$subAdmin->name}";

        return redirect()->back()->with('success', $msg);
    }

    public function destroy(User $subAdmin)
    {
        if (!$subAdmin->isSubAdmin()) {
            abort(404);
        }

        $subAdmin->delete();

        return redirect()->back()->with('success', 'تم حذف حساب المسؤول الفرعي');
    }
}
