// A small file system for Go in the browser, kept in IndexedDB, so that
// settings, drawings and Pine scripts survive a reload.
(() => {
  const S_DIR = 0o040000, S_REG = 0o100000
  const C = { O_RDONLY: 0, O_WRONLY: 1, O_RDWR: 2, O_CREAT: 64, O_EXCL: 128, O_TRUNC: 512, O_APPEND: 1024, O_DIRECTORY: 65536 }
  const nodes = new Map(), fds = new Map()
  let ino = 1, nextFd = 10, db = null, dirty = new Set(), timer = 0
  const node = (dir, mode = 0o777) => ({ ino: ino++, dir, mode, data: new Uint8Array(0), size: 0, mtime: Date.now() })
  for (const d of ["/", "/tmp", "/home", "/home/.config", "/home/.cache"]) nodes.set(d, node(true))
  const err = (code) => Object.assign(new Error(code), { code })
  const norm = (p) => {
    const out = []
    for (const s of String(p).split("/")) { if (s === "..") out.pop(); else if (s && s !== ".") out.push(s) }
    return "/" + out.join("/")
  }
  const parent = (p) => p.slice(0, p.lastIndexOf("/")) || "/"
  const get = (p) => { const n = nodes.get(norm(p)); if (!n) throw err("ENOENT"); return n }
  const file = (fd) => { const f = fds.get(fd); if (!f) throw err("EBADF"); return f }
  const inDir = (p) => { const d = nodes.get(parent(p)); if (!d) throw err("ENOENT"); if (!d.dir) throw err("ENOTDIR") }
  const touch = (p) => {
    if (p && p.startsWith("/home/")) { dirty.add(p); timer ||= setTimeout(flush, 400) }
  }
  const pathOf = (n) => { for (const [p, m] of nodes) if (m === n) return p }
  function flush() {
    clearTimeout(timer); timer = 0
    if (!db || !dirty.size) return
    const tx = db.transaction("files", "readwrite"), store = tx.objectStore("files")
    for (const p of dirty) {
      const n = nodes.get(p)
      if (n) store.put({ dir: n.dir, mode: n.mode, mtime: n.mtime, data: n.data.slice(0, n.size) }, p)
      else store.delete(p)
    }
    dirty = new Set()
    tx.onerror = tx.onabort = () => console.warn("OpenBar: could not save", tx.error)
  }
  const resize = (n, size) => {
    if (size > n.data.length) { const d = new Uint8Array(Math.max(size, n.data.length * 2)); d.set(n.data.subarray(0, n.size)); n.data = d }
    else if (size < n.size) n.data.fill(0, size, n.size)
    n.size = size; n.mtime = Date.now()
  }
  const stat = (n) => ({
    dev: 1, ino: n.ino, mode: (n.dir ? S_DIR : S_REG) | (n.mode & 0o777), nlink: 1, uid: 0, gid: 0, rdev: 0,
    size: n.size, blksize: 4096, blocks: Math.ceil(n.size / 512), atimeMs: n.mtime, mtimeMs: n.mtime, ctimeMs: n.mtime,
    isDirectory: () => n.dir,
  })
  const ops = {
    open(p, flags, mode) {
      p = norm(p)
      let n = nodes.get(p)
      if (n && flags & C.O_CREAT && flags & C.O_EXCL) throw err("EEXIST")
      if (!n) {
        if (!(flags & C.O_CREAT)) throw err("ENOENT")
        inDir(p); n = node(false, mode); nodes.set(p, n); touch(p)
      }
      if (n.dir && flags & 3) throw err("EISDIR")
      if (!n.dir && flags & C.O_DIRECTORY) throw err("ENOTDIR")
      if (flags & C.O_TRUNC && !n.dir) { resize(n, 0); touch(p) }
      fds.set(nextFd, { n, pos: 0, flags })
      return nextFd++
    },
    close(fd) { file(fd); fds.delete(fd) },
    read(fd, buf, off, len, pos) {
      const f = file(fd), at = pos ?? f.pos
      if (f.n.dir) throw err("EISDIR")
      const k = Math.max(0, Math.min(len, f.n.size - at))
      buf.set(f.n.data.subarray(at, at + k), off)
      if (pos == null) f.pos += k
      return k
    },
    write(fd, buf, off, len, pos) {
      if (fd === 1 || fd === 2) return globalThis.fs.writeSync(fd, buf.subarray(off, off + len))
      const f = file(fd), at = f.flags & C.O_APPEND ? f.n.size : pos ?? f.pos
      if (at + len > f.n.size) resize(f.n, at + len)
      f.n.data.set(buf.subarray(off, off + len), at); f.n.mtime = Date.now()
      if (pos == null) f.pos = at + len
      touch(pathOf(f.n))
      return len
    },
    fstat: (fd) => stat(file(fd).n), stat: (p) => stat(get(p)), lstat: (p) => stat(get(p)),
    mkdir(p, mode) { p = norm(p); if (nodes.has(p)) throw err("EEXIST"); inDir(p); nodes.set(p, node(true, mode)); touch(p) },
    readdir(p) {
      p = norm(p); if (!get(p).dir) throw err("ENOTDIR")
      const base = p === "/" ? "/" : p + "/"
      return [...nodes.keys()].filter((k) => k !== "/" && k.startsWith(base) && !k.slice(base.length).includes("/")).map((k) => k.slice(base.length))
    },
    unlink(p) { p = norm(p); if (get(p).dir) throw err("EISDIR"); nodes.delete(p); touch(p) },
    rmdir(p) { p = norm(p); if (!get(p).dir) throw err("ENOTDIR"); if (ops.readdir(p).length) throw err("ENOTEMPTY"); nodes.delete(p); touch(p) },
    rename(a, b) {
      a = norm(a); b = norm(b); get(a); inDir(b)
      if (a === b) return
      for (const k of [...nodes.keys()]) if (k === a || k.startsWith(a + "/")) {
        const to = b + k.slice(a.length); nodes.set(to, nodes.get(k)); nodes.delete(k); touch(k); touch(to)
      }
    },
    chmod(p, mode) { get(p).mode = mode }, fchmod(fd, mode) { file(fd).n.mode = mode },
    chown() {}, fchown() {}, lchown() {}, fsync() {},
    utimes(p, _, m) { get(p).mtime = m * 1000; touch(norm(p)) },
    truncate(p, n) { resize(get(p), n); touch(norm(p)) }, ftruncate(fd, n) { const f = file(fd); resize(f.n, n); touch(pathOf(f.n)) },
    link() { throw err("ENOSYS") }, symlink() { throw err("ENOSYS") }, readlink() { throw err("EINVAL") },
  }
  let line = ""
  const text = new TextDecoder()
  const fs = {
    constants: C,
    writeSync(_, buf) {
      line += text.decode(buf)
      const i = line.lastIndexOf("\n")
      if (i >= 0) { console.log(line.slice(0, i)); line = line.slice(i + 1) }
      return buf.length
    },
  }
  for (const [name, op] of Object.entries(ops)) fs[name] = (...args) => {
    const done = args.pop()
    let r
    try { r = op(...args) } catch (e) { if (!e.code) console.error(e); done(e.code ? e : err("EIO")); return }
    done(null, r)
  }
  globalThis.fs = fs
  globalThis.process = {
    getuid: () => 0, getgid: () => 0, geteuid: () => 0, getegid: () => 0, getgroups: () => [],
    pid: 1, ppid: 1, umask: () => 0, cwd: () => "/home", chdir() {},
  }
  globalThis.openbarFiles = {
    flush,
    async load() {
      try {
        db = await new Promise((ok, no) => {
          const r = indexedDB.open("openbar", 1)
          r.onupgradeneeded = () => r.result.createObjectStore("files")
          r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error)
        })
        await new Promise((ok, no) => {
          const r = db.transaction("files").objectStore("files").openCursor()
          r.onerror = () => no(r.error)
          r.onsuccess = () => {
            const c = r.result
            if (!c) return ok()
            const v = c.value
            nodes.set(c.key, { ...node(v.dir, v.mode), data: v.data, size: v.data.length, mtime: v.mtime })
            c.continue()
          }
        })
        // A folder whose own record was lost must not hide its files.
        for (const k of [...nodes.keys()]) for (let d = parent(k); !nodes.has(d); d = parent(d)) nodes.set(d, node(true))
      } catch (e) { console.warn("OpenBar: nothing will be saved", e) }
      // The first run on a phone: the chart alone, without the side panel.
      const dir = "/home/.config/OpenBar", settings = dir + "/settings.json"
      if (!nodes.has(settings) && Math.min(screen.width, screen.height) < 600) {
        const data = new TextEncoder().encode(JSON.stringify({ Chart: { Watchlist: "hidden" }, FavBar: false, AutoUpdate: false }))
        if (!nodes.has(dir)) { nodes.set(dir, node(true)); touch(dir) }
        nodes.set(settings, { ...node(false, 0o600), data, size: data.length }); touch(settings)
      }
    },
  }
  addEventListener("pagehide", flush)
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush() })
})()
