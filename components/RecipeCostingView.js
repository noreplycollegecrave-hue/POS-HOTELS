"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  FlaskConical,
  Plus,
  Trash2,
  RefreshCw,
  TrendingUp,
  History,
  Save,
  X,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function RecipeCostingView() {
  const [subView, setSubView] = useState("recipes"); // recipes | consumption
  const [recipes, setRecipes] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [consumption, setConsumption] = useState([]);
  const [modal, setModal] = useState(null);
  const [historyModal, setHistoryModal] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/recipes");
      const d = res.data?.data || {};
      setRecipes(d.recipes || []);
      setMenuItems(d.menuItems || []);
      setInventoryItems(d.inventoryItems || []);
      setConsumption(d.consumptionComparison || []);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) {
        load();
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [load]);

  const openNew = () => {
    const firstMenu = menuItems[0];
    setModal({
      menuItemId: firstMenu?.id || "",
      ingredients: [{ inventoryItemId: inventoryItems[0]?.id || "", quantity: 1 }],
    });
  };

  const openEdit = (r) => {
    setModal({
      menuItemId: r.menuItemId,
      ingredients: (r.ingredients || []).map((i) => ({
        inventoryItemId: i.inventoryItemId,
        quantity: i.quantity,
      })),
    });
  };

  const saveRecipe = async (e) => {
    e.preventDefault();
    if (!modal || !modal.menuItemId || busy) return;
    const menu = menuItems.find((m) => m.id === modal.menuItemId);
    setBusy(true);
    try {
      await hotelApi.post("/recipes", {
        menuItemId: modal.menuItemId,
        menuItemName: menu?.name || "",
        sellingPrice: Number(menu?.price || 0),
        ingredients: modal.ingredients,
      });
      toast.success("Recipe saved! Auto-deduction enabled.");
      setModal(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save recipe");
    } finally {
      setBusy(false);
    }
  };

  const deleteRecipe = async (id) => {
    if (!window.confirm("Delete this recipe?")) return;
    try {
      await hotelApi.delete(`/recipes/${id}`);
      toast.success("Recipe deleted");
      load();
    } catch {
      toast.error("Failed to delete recipe");
    }
  };

  const avgFoodCostPct = recipes.length
    ? Math.round(recipes.reduce((s, r) => s + Number(r.foodCostPct || 0), 0) / recipes.length)
    : 0;

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-orange-600" /> Recipe &amp; Food Costing
          </h2>
          <p className="text-slate-500">Ingredient mapping, auto-deduction, margins &amp; expected vs actual usage.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-1">
            <button onClick={() => setSubView("recipes")} className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer ${subView === "recipes" ? "bg-orange-600 text-white" : "text-slate-600"}`}>
              Recipes ({recipes.length})
            </button>
            <button onClick={() => setSubView("consumption")} className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer ${subView === "consumption" ? "bg-orange-600 text-white" : "text-slate-600"}`}>
              Expected vs Actual
            </button>
          </div>
          <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button onClick={openNew} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Create Recipe
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white">
          <p className="text-[10px] font-bold uppercase opacity-85">Active Recipes</p>
          <p className="text-2xl font-black mt-0.5">{recipes.length}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Avg Food Cost %</p>
          <p className="text-2xl font-black text-slate-900 mt-0.5">{avgFoodCostPct}%</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Menu Items</p>
          <p className="text-2xl font-black text-slate-900 mt-0.5">{menuItems.length}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Raw Materials</p>
          <p className="text-2xl font-black text-emerald-600 mt-0.5">{inventoryItems.length}</p>
        </div>
      </div>

      {subView === "recipes" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recipes.length === 0 ? (
            <p className="col-span-full p-10 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">
              No recipes mapped yet. Click &quot;Create Recipe&quot; to link menu items with raw materials for automatic stock deduction.
            </p>
          ) : (
            recipes.map((r) => (
              <div key={r.id} className="p-4 rounded-3xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-black text-sm text-slate-900">{r.menuItemName}</h4>
                    <p className="text-[10px] text-slate-500">Sold: {r.servingsSold || 0} servings • Auto-deduct ON</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => setHistoryModal(r)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer" title="Cost History"><History className="w-3.5 h-3.5" /></button>
                    <button onClick={() => openEdit(r)} className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 font-bold cursor-pointer">Edit</button>
                    <button onClick={() => deleteRecipe(r.id)} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-2.5 rounded-2xl">
                  <div><p className="text-[9px] font-bold uppercase text-slate-400">Food Cost</p><p className="font-black text-rose-600">{inr(r.liveFoodCost)}</p></div>
                  <div><p className="text-[9px] font-bold uppercase text-slate-400">Price</p><p className="font-black text-slate-900">{inr(r.sellingPrice)}</p></div>
                  <div><p className="text-[9px] font-bold uppercase text-slate-400">Gross Margin</p><p className="font-black text-emerald-700">{inr(r.grossContribution)} ({r.marginPct}%)</p></div>
                </div>

                <div className="space-y-1">
                  {(r.ingredients || []).map((i, idx) => (
                    <div key={idx} className="flex justify-between text-[11px] text-slate-600">
                      <span>{i.name} ({i.quantity} {i.unit})</span>
                      <span className="font-mono font-bold">{inr(i.cost)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[600px]">
              <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-500">
                <tr><th className="p-3.5">Ingredient</th><th className="p-3.5">Expected Used</th><th className="p-3.5">Actual Used</th><th className="p-3.5">Variance</th><th className="p-3.5">Unit Cost</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consumption.length === 0 ? (
                  <tr><td colSpan={5} className="p-8 text-center text-slate-400">No inventory consumption data yet.</td></tr>
                ) : (
                  consumption.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3.5 font-bold text-slate-900">{c.name}</td>
                      <td className="p-3.5 font-mono">{c.expected} {c.unit}</td>
                      <td className="p-3.5 font-mono">{c.actual} {c.unit}</td>
                      <td className={`p-3.5 font-mono font-black ${c.variance > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                        {c.variance > 0 ? "+" : ""}{c.variance} {c.unit}
                      </td>
                      <td className="p-3.5">{inr(c.unitCost)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Recipe Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <form onSubmit={saveRecipe} className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Map Recipe Ingredients</h3>
              <button type="button" onClick={() => setModal(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <select required value={modal.menuItemId} onChange={(e) => setModal({ ...modal, menuItemId: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="">Select Menu Item...</option>
              {menuItems.map((m) => <option key={m.id} value={m.id}>{m.name} (₹{m.price})</option>)}
            </select>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {modal.ingredients.map((row, idx) => (
                <div key={idx} className="flex gap-2">
                  <select
                    required
                    value={row.inventoryItemId}
                    onChange={(e) => {
                      const next = [...modal.ingredients];
                      next[idx] = { ...next[idx], inventoryItemId: e.target.value };
                      setModal({ ...modal, ingredients: next });
                    }}
                    className="flex-1 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="">Raw material...</option>
                    {inventoryItems.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit} • ₹{i.unitCost})</option>)}
                  </select>
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={row.quantity}
                    onChange={(e) => {
                      const next = [...modal.ingredients];
                      next[idx] = { ...next[idx], quantity: e.target.value };
                      setModal({ ...modal, ingredients: next });
                    }}
                    placeholder="Qty"
                    className="w-24 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setModal({ ...modal, ingredients: modal.ingredients.filter((_, i) => i !== idx) })}
                    className="p-2 rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setModal({ ...modal, ingredients: [...modal.ingredients, { inventoryItemId: "", quantity: 1 }] })}
              className="text-orange-600 font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Ingredient Row
            </button>

            <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Save className="w-3.5 h-3.5" /> {busy ? "Saving..." : "Save Recipe & Costing"}
            </button>
          </form>
        </div>
      )}

      {/* Recipe Cost History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-orange-600" /> Cost History — {historyModal.menuItemName}
              </h4>
              <button onClick={() => setHistoryModal(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {(historyModal.costHistory || []).slice().reverse().map((h, i) => (
                <div key={i} className="py-2 flex justify-between">
                  <span className="text-slate-500">{new Date(h.date).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</span>
                  <span className="font-mono font-black text-slate-900">{inr(h.cost)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
