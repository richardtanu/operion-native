import { useEffect, useState } from 'react';
import { viewUpload } from '../api/uploads';
import { useAuth } from '../auth/AuthContext';

type Link = { url: string; expiresAt: number };

/** Ask again this long before a link runs out, so an image never loads a dead one. */
const MARGIN_MS = 30_000;

// One link per upload for the whole app: a unit page shows the same photo in
// its box, its row and the info panel, and should ask the server once.
const links = new Map<string, Link>();
const asking = new Map<string, Promise<Link | null>>();

function fresh(id: string): Link | null {
  const link = links.get(id);
  return link && link.expiresAt - MARGIN_MS > Date.now() ? link : null;
}

function ask(id: string, token: string): Promise<Link | null> {
  const pending = asking.get(id);
  if (pending) return pending;
  const request = viewUpload(id, token)
    .then((view) => {
      const link = { url: view.getUrl, expiresAt: Date.parse(view.expiresAt) || Date.now() + 60_000 };
      links.set(id, link);
      return link;
    })
    .catch(() => null)
    .finally(() => asking.delete(id));
  asking.set(id, request);
  return request;
}

/**
 * A viewable link for an upload (BE-23's 5-minute signed link): undefined
 * while it loads, null when there's no upload or the server won't give one.
 * Links are shared across screens and asked for again shortly before they expire.
 */
export function useUploadUrl(uploadId: string | null | undefined): string | null | undefined {
  const { token } = useAuth();
  const [url, setUrl] = useState<string | null | undefined>(() => (uploadId ? fresh(uploadId)?.url : null));

  useEffect(() => {
    if (!uploadId || !token) {
      setUrl(null);
      return;
    }
    let live = true;
    setUrl(fresh(uploadId)?.url);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      const known = fresh(uploadId);
      const next = known ? Promise.resolve(known) : ask(uploadId, token);
      next.then((link) => {
        if (!live) return;
        setUrl(link?.url ?? null);
        if (link) timer = setTimeout(load, Math.max(5_000, link.expiresAt - MARGIN_MS - Date.now()));
      });
    };
    load();
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, [uploadId, token]);

  return url;
}
