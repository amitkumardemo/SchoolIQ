"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Package, Plus, Trash2, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";

interface BookItem {
  id: string;
  title: string;
  author: string;
  isbn: string;
  category: string;
  copiesTotal: number;
  copiesAvailable: number;
}

interface BookIssue {
  id: string;
  bookId: string;
  bookTitle: string;
  borrowerName: string;
  borrowerRole: string;
  issueDate: string;
  dueDate: string;
  status: "Issued" | "Returned";
}

interface InventoryItem {
  id: string;
  itemName: string;
  category: string;
  quantity: number;
  unit: string;
  location: string;
  condition: string;
}

export const OperationsLibraryView: React.FC<{ defaultTab?: "library" | "inventory" }> = ({
  defaultTab = "library",
}) => {
  const { toast } = useToast();
  const [tab, setTab] = useState<"library" | "inventory">(defaultTab);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [issues, setIssues] = useState<BookIssue[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [bookForm, setBookForm] = useState({
    title: "",
    author: "",
    isbn: "",
    category: "Academic",
    copiesTotal: "5",
  });

  const [issueForm, setIssueForm] = useState({
    bookId: "",
    borrowerName: "",
    borrowerRole: "Student",
    dueDate: "",
  });

  const [invForm, setInvForm] = useState({
    itemName: "",
    category: "Furniture",
    quantity: "10",
    unit: "Units",
    location: "Main Store",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/operations/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setBooks(Array.isArray(json?.books) ? json.books : []);
      setIssues(Array.isArray(json?.bookIssues) ? json.bookIssues : []);
      setInventory(Array.isArray(json?.inventory) ? json.inventory : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/school/operations/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...bookForm, copiesTotal: Number(bookForm.copiesTotal || 1) }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Book added to library catalog!", variant: "success" });
      setBookForm({ title: "", author: "", isbn: "", category: "Academic", copiesTotal: "5" });
      await loadData();
    } catch {
      toast({ title: "Could not save book.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleIssueBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/school/operations/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(issueForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "Failed");
      toast({ title: "Book issued!", variant: "success" });
      setIssueForm({ bookId: "", borrowerName: "", borrowerRole: "Student", dueDate: "" });
      await loadData();
    } catch (err: any) {
      toast({ title: err?.message || "Could not issue book.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleReturnBook = async (id: string) => {
    try {
      const res = await fetch(`/api/school/operations/issues/${encodeURIComponent(id)}/return`, {
        method: "PATCH",
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Book marked returned!", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not return book.", variant: "danger" });
    }
  };

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/school/operations/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...invForm, quantity: Number(invForm.quantity || 1) }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Inventory item saved!", variant: "success" });
      setInvForm({ itemName: "", category: "Furniture", quantity: "10", unit: "Units", location: "Main Store" });
      await loadData();
    } catch {
      toast({ title: "Could not save inventory item.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBook = async (id: string) => {
    await fetch(`/api/school/operations/books/${encodeURIComponent(id)}`, { method: "DELETE" });
    toast({ title: "Book deleted.", variant: "success" });
    await loadData();
  };

  const handleDeleteInventory = async (id: string) => {
    await fetch(`/api/school/operations/inventory/${encodeURIComponent(id)}`, { method: "DELETE" });
    toast({ title: "Item deleted.", variant: "success" });
    await loadData();
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Operations & Library"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Operations" },
        ]}
      />

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("library")}
          className={`cursor-pointer px-4 py-2 rounded-xl font-bold flex items-center gap-2 border ${
            tab === "library"
              ? "bg-[#081B4B] text-white border-[#081B4B]"
              : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Library Catalog ({books.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("inventory")}
          className={`cursor-pointer px-4 py-2 rounded-xl font-bold flex items-center gap-2 border ${
            tab === "inventory"
              ? "bg-[#081B4B] text-white border-[#081B4B]"
              : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          <span>Campus Inventory ({inventory.length})</span>
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <OrbitLoader size="md" label="loading" />
        </div>
      ) : tab === "library" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-4">
            <Card>
              <CardContent className="p-4 space-y-3">
                <h3 className="font-bold text-sm text-slate-900">Add Book to Catalog</h3>
                <form onSubmit={handleAddBook} className="space-y-2.5">
                  <input
                    type="text"
                    required
                    value={bookForm.title}
                    onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                    placeholder="Book Title *"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                  />
                  <input
                    type="text"
                    value={bookForm.author}
                    onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                    placeholder="Author"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={bookForm.isbn}
                      onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                      placeholder="ISBN"
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                    />
                    <input
                      type="number"
                      min={1}
                      value={bookForm.copiesTotal}
                      onChange={(e) => setBookForm({ ...bookForm, copiesTotal: e.target.value })}
                      placeholder="Copies"
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                    />
                  </div>
                  <Button
                    type="submit"
                    isLoading={saving}
                    className="cursor-pointer w-full bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold"
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Add Book
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-3">
                <h3 className="font-bold text-sm text-slate-900">Issue Book</h3>
                <form onSubmit={handleIssueBook} className="space-y-2.5">
                  <select
                    required
                    value={issueForm.bookId}
                    onChange={(e) => setIssueForm({ ...issueForm, bookId: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white outline-none"
                  >
                    <option value="">Select Book *</option>
                    {books
                      .filter((b) => b.copiesAvailable > 0)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.title} ({b.copiesAvailable} avail.)
                        </option>
                      ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={issueForm.borrowerName}
                    onChange={(e) => setIssueForm({ ...issueForm, borrowerName: e.target.value })}
                    placeholder="Student / Staff Name *"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                  />
                  <input
                    type="date"
                    value={issueForm.dueDate}
                    onChange={(e) => setIssueForm({ ...issueForm, dueDate: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                  />
                  <Button
                    type="submit"
                    isLoading={saving}
                    className="cursor-pointer w-full bg-teal-600 hover:bg-teal-700 text-white font-bold"
                  >
                    Issue Book
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <Card>
              <CardContent className="p-4 space-y-3">
                <h3 className="font-bold text-sm text-slate-900">Books Catalog</h3>
                {books.length === 0 ? (
                  <p className="py-6 text-center text-slate-400">No books added yet.</p>
                ) : (
                  <div className="space-y-2">
                    {books.map((b) => (
                      <div
                        key={b.id}
                        className="p-3 rounded-xl border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-bold text-slate-900">{b.title}</p>
                          <p className="text-[11px] text-slate-500">
                            {b.author} • Available: {b.copiesAvailable}/{b.copiesTotal}
                          </p>
                        </div>
                        <button
                          type="button"
                          title="Delete Book"
                          aria-label="Delete Book"
                          onClick={() => void handleDeleteBook(b.id)}
                          className="uiverse-pill-btn uiverse-pill-sm text-rose-600 hover:bg-rose-50"
                        >
                          <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                          <span className="uiverse-pill-label">Delete</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-3">
                <h3 className="font-bold text-sm text-slate-900">Book Issue &amp; Return Register</h3>
                {issues.length === 0 ? (
                  <p className="py-6 text-center text-slate-400">No books issued yet.</p>
                ) : (
                  <div className="space-y-2">
                    {issues.map((i) => (
                      <div
                        key={i.id}
                        className="p-3 rounded-xl border border-slate-200 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-bold text-slate-900">{i.bookTitle}</p>
                          <p className="text-[11px] text-slate-500">
                            Borrower: {i.borrowerName} • Issued: {i.issueDate}
                          </p>
                        </div>
                        {i.status === "Issued" ? (
                          <button
                            type="button"
                            title="Return Book"
                            aria-label="Return Book"
                            onClick={() => void handleReturnBook(i.id)}
                            className="uiverse-pill-btn uiverse-pill-sm bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                          >
                            <span className="uiverse-pill-icon"><RotateCcw className="h-3.5 w-3.5" /></span>
                            <span className="uiverse-pill-label">Return</span>
                          </button>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                            Returned
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4">
            <CardContent className="p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Add Inventory Item</h3>
              <form onSubmit={handleAddInventory} className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={invForm.itemName}
                  onChange={(e) => setInvForm({ ...invForm, itemName: e.target.value })}
                  placeholder="Item Name *"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    value={invForm.quantity}
                    onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })}
                    placeholder="Quantity"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                  />
                  <input
                    type="text"
                    value={invForm.location}
                    onChange={(e) => setInvForm({ ...invForm, location: e.target.value })}
                    placeholder="Location"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                  />
                </div>
                <Button
                  type="submit"
                  isLoading={saving}
                  className="cursor-pointer w-full bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Save Item
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardContent className="p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Inventory Register</h3>
              {inventory.length === 0 ? (
                <p className="py-8 text-center text-slate-400">No inventory items recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {inventory.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-slate-200 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{item.itemName}</p>
                        <p className="text-[11px] text-slate-500">
                          Qty: {item.quantity} {item.unit} • {item.location}
                        </p>
                      </div>
                      <button
                        type="button"
                        title="Delete Item"
                        aria-label="Delete Item"
                        onClick={() => void handleDeleteInventory(item.id)}
                        className="uiverse-pill-btn uiverse-pill-sm text-rose-600 hover:bg-rose-50"
                      >
                        <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                        <span className="uiverse-pill-label">Delete</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
