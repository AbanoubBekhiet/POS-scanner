<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Unit;
use Inertia\Inertia;

class UnitsController extends Controller
{
    public function index(Request $request){
        $search = $request->input('search');
        $query = Unit::query();

        if ($search) {
            $query->where('name', 'like', '%' . $search . '%');
        }

        $units = $query->get()->map(function($unit) {
            return [
                'id' => $unit->id,
                'name' => $unit->name,
                // Check if any products use this unit by checking product table
                'products_count' => \App\Models\Product::where('unit', $unit->name)->count(),
            ];
        });

        return Inertia::render('units/Index', [
            'units' => $units,
            'filters' => ['search' => $search]
        ]);
    }

    public function store(Request $request){
        $request->validate([
            'name' => 'required|string|max:255|unique:units,name',
        ]);

        Unit::create([
            'name' => $request->name,
        ]);

        session()->flash('success', 'تم إضافة الوحدة بنجاح!');
        return redirect()->route('units');
    }

    public function update(Request $request, $id){
        $unit = Unit::findOrFail($id);
        
        $request->validate([
            'name' => 'required|string|max:255|unique:units,name,' . $id,
        ]);

        // If unit name is changed, update the products that use the old name
        $oldName = $unit->name;
        $unit->update([
            'name' => $request->name,
        ]);

        if ($oldName !== $request->name) {
            \App\Models\Product::where('unit', $oldName)->update(['unit' => $request->name]);
        }

        session()->flash('success', 'تم تحديث الوحدة بنجاح!');
        return redirect()->route('units');
    }

    public function destroy($id){
        $unit = Unit::findOrFail($id);

        if (\App\Models\Product::where('unit', $unit->name)->exists()) {
            session()->flash('error', 'لا يمكن حذف الوحدة لأنها مستخدمة في منتجات!');
            return redirect()->route('units');
        }

        try {
            $unit->delete();
            session()->flash('success', 'تم حذف الوحدة بنجاح!');
        } catch (\Exception $e) {
            \Log::error("Failed to delete unit {$id}: " . $e->getMessage());
            session()->flash('error', 'حدث خطأ أثناء حذف الوحدة: ' . $e->getMessage());
        }
        return redirect()->route('units');
    }
}
