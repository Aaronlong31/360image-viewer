'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { supabase, type Panorama } from '@/lib/supabase';
import AdminCard from '@/components/AdminCard';
import UploadModal from '@/components/UploadModal';
import EditModal from '@/components/EditModal';

function storagePathFromUrl(url: string): string | null {
  const marker = '/storage/v1/object/public/panoramas/';
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length));
}

export default function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [existing, setExisting] = useState<Panorama[]>([]);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [existingHashes, setExistingHashes] = useState<Set<string>>(new Set());

  const [sortMode, setSortMode] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Panorama | null>(null);

  const isAdmin = session?.user?.app_metadata?.role === 'admin';

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadExisting = useCallback(async () => {
    setLoadingExisting(true);
    const { data } = await supabase
      .from('panoramas')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    setExisting(data ?? []);
    setLoadingExisting(false);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    supabase
      .from('panoramas')
      .select('content_hash')
      .then(({ data }) => {
        const set = new Set<string>();
        (data ?? []).forEach((r) => {
          if (r.content_hash) set.add(r.content_hash);
        });
        setExistingHashes(set);
      });
    loadExisting();
  }, [isAdmin, loadExisting]);

  const signIn = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setAuthBusy(true);
      setAuthError('');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setAuthError(error.message);
      setAuthBusy(false);
    },
    [email, password],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = existing.findIndex((x) => x.id === active.id);
      const newIndex = existing.findIndex((x) => x.id === over.id);
      if (oldIndex < 0 || newIndex < 0) return;
      const next = arrayMove(existing, oldIndex, newIndex);
      setExisting(next);
      Promise.all(
        next.map((p, i) => supabase.from('panoramas').update({ sort_order: i }).eq('id', p.id)),
      ).then((results) => {
        const err = results.find((r) => r.error);
        if (err?.error) {
          window.alert(`排序保存失败：${err.error.message}`);
          loadExisting();
        }
      });
    },
    [existing, loadExisting],
  );

  const deleteExisting = useCallback(async (p: Panorama) => {
    if (!window.confirm(`确定删除「${p.title}」？此操作不可恢复。`)) return;
    const paths: string[] = [];
    const main = storagePathFromUrl(p.image_url);
    if (main) paths.push(main);
    const thumb = p.thumbnail_url ? storagePathFromUrl(p.thumbnail_url) : null;
    if (thumb) paths.push(thumb);
    try {
      if (paths.length) await supabase.storage.from('panoramas').remove(paths);
    } catch {
      // 忽略存储删除失败，继续删数据库记录
    }
    const { error } = await supabase.from('panoramas').delete().eq('id', p.id);
    if (error) {
      window.alert(`删除失败：${error.message}`);
      return;
    }
    setExisting((prev) => prev.filter((x) => x.id !== p.id));
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (!authReady) {
    return (
      <main className="admin">
        <p className="hint">加载中…</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="admin">
        <form className="auth-card" onSubmit={signIn}>
          <h1>管理员登录</h1>
          <label>
            邮箱
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
            />
          </label>
          <label>
            密码
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </label>
          {authError && <p className="auth-error">{authError}</p>}
          <button type="submit" className="btn btn-primary" disabled={authBusy}>
            {authBusy ? '登录中…' : '登录'}
          </button>
        </form>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="admin">
        <div className="auth-card">
          <h1>无权限</h1>
          <p>当前账号（{session.user.email}）不是管理员。</p>
          <button type="button" className="btn" onClick={signOut}>
            退出登录
          </button>
          <Link href="/" className="back-link">
            ← 返回画廊
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="admin">
      <header className="admin-header">
        <div>
          <h1>图片管理</h1>
          <p>已登录：{session.user.email} · 共 {existing.length} 张</p>
        </div>
        <div className="admin-actions">
          <Link href="/" className="btn-ghost">
            ← 返回画廊
          </Link>
          <button type="button" className="btn-ghost" onClick={signOut}>
            退出
          </button>
        </div>
      </header>

      <div className="admin-toolbar">
        <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}>
          ＋ 添加图片
        </button>
        <button type="button" className="btn" onClick={() => setSortMode((v) => !v)}>
          {sortMode ? '完成排序' : '排序'}
        </button>
      </div>

      {loadingExisting ? (
        <p className="hint">加载中…</p>
      ) : existing.length === 0 ? (
        <p className="hint">暂无图片，点「添加图片」上传。</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={existing.map((p) => p.id)} strategy={rectSortingStrategy}>
            <div className="admin-grid">
              {existing.map((p) => (
                <AdminCard
                  key={p.id}
                  panorama={p}
                  sortMode={sortMode}
                  onEdit={(item) => setEditing(item)}
                  onDelete={deleteExisting}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {showAdd && (
        <UploadModal
          existingHashes={existingHashes}
          onClose={() => setShowAdd(false)}
          onUploaded={loadExisting}
        />
      )}
      {editing && (
        <EditModal
          panorama={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            loadExisting();
          }}
        />
      )}
    </main>
  );
}
