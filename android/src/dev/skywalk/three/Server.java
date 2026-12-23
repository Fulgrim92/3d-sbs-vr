package dev.skywalk.three;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;

/**
 * A very small web server: gives the computer the page that draws the scenes and passes on the two notes with which computer and phone
 * agree on a direct connection. Runs only while the app is open, answers only addresses of the home network, and keeps nothing.
 */
class Server implements Runnable {
    interface Pages { InputStream open(String name) throws IOException; }

    static final int MOST = 200000;
    private final Pages pages;
    private final ServerSocket door;
    private volatile String info = "", offer = "", answer = "";
    private final Object turn = new Object();

    Server(Pages p, int port) throws IOException {
        pages = p;
        door = new ServerSocket(port, 16);
        Thread t = new Thread(this, "door");
        t.setDaemon(true);
        t.start();
    }

    int port() { return door.getLocalPort(); }
    void info(String s) { info = s; }
    String take() { String o = offer; offer = ""; return o; }
    void answer(String s) { synchronized (turn) { answer = s; turn.notifyAll(); } }
    void close() { try { door.close(); } catch (IOException e) { } }

    @Override
    public void run() {
        while (!door.isClosed()) try {
            Thread t = new Thread(new Guest(this, door.accept()), "guest");
            t.setDaemon(true);
            t.start();
        } catch (IOException e) { if (door.isClosed()) return; }
    }

    static boolean home(InetAddress a) { return a.isSiteLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress(); }

    /** Browsers hide their own address behind a made-up name; here both real ones are known. */
    static String real(String sdp, InetAddress a) { return sdp.replaceAll("[0-9A-Za-z-]+\\.local", a.getHostAddress().replaceAll("%.*", "")); }

    private static class Guest implements Runnable {
        final Server s;
        final Socket c;
        Guest(Server s, Socket c) { this.s = s; this.c = c; }

        @Override
        public void run() {
            try (Socket k = c) {
                k.setSoTimeout(15000);
                if (home(k.getInetAddress())) serve(k);
            } catch (Exception e) { }
        }

        private static String line(InputStream i) throws IOException {
            StringBuilder b = new StringBuilder();
            for (int n; (n = i.read()) >= 0 && n != '\n'; ) { if (n != '\r') b.append((char) n); if (b.length() > 8000) throw new IOException("long"); }
            return b.toString();
        }

        private void serve(Socket k) throws Exception {
            InputStream in = new java.io.BufferedInputStream(k.getInputStream());
            String[] r = line(in).split(" ");
            int len = 0;
            boolean own = false, ip = false;
            for (String h; !(h = line(in)).isEmpty(); ) {
                String l = h.toLowerCase(java.util.Locale.ROOT);
                if (l.startsWith("content-length:")) len = Integer.parseInt(l.substring(15).trim());
                if (l.startsWith("x-sky:")) own = true;
                if (l.startsWith("host:")) ip = l.substring(5).trim().matches("[0-9.]+(:\\d+)?|localhost(:\\d+)?"); // a foreign site cannot pose as this one
            }
            if (r.length < 2 || !ip || len < 0 || len > MOST) { reply(k, 400, "text/plain", "no".getBytes("UTF-8")); return; }
            String p = r[1].replaceAll("\\?.*", "");
            if (r[0].equals("GET") && (p.equals("/") || p.equals("/view.html"))) {
                try (InputStream f = s.pages.open(p.length() > 1 ? "view.html" : "pc.html")) { reply(k, 200, "text/html; charset=utf-8", all(f)); }
            } else if (own && p.equals("/hello") && !s.info.isEmpty()) reply(k, 200, "application/json", s.info.getBytes("UTF-8"));
            else if (own && p.equals("/offer") && r[0].equals("POST")) {
                byte[] b = new byte[len];
                for (int n, at = 0; at < len; at += n) if ((n = in.read(b, at, len - at)) < 0) return;
                String a;
                synchronized (s.turn) {
                    s.answer = "";
                    s.offer = real(new String(b, "UTF-8"), k.getInetAddress());
                    long end = System.currentTimeMillis() + 9000;
                    for (long t; s.answer.isEmpty() && (t = end - System.currentTimeMillis()) > 0; ) s.turn.wait(t);
                    a = s.answer;
                    if (a.isEmpty()) s.offer = "";
                }
                if (a.isEmpty()) reply(k, 503, "text/plain", new byte[0]); else reply(k, 200, "text/plain", real(a, k.getLocalAddress()).getBytes("UTF-8"));
            } else reply(k, 404, "text/plain", new byte[0]);
        }

        private static void reply(Socket k, int code, String type, byte[] b) throws IOException {
            OutputStream o = k.getOutputStream();
            o.write(("HTTP/1.1 " + code + " -\r\nContent-Type: " + type + "\r\nContent-Length: " + b.length + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes("UTF-8"));
            o.write(b);
            o.flush();
        }

        private static byte[] all(InputStream i) throws IOException {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
            return o.toByteArray();
        }
    }
}
