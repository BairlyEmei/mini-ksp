#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""一键启动迷你坎巴拉：本地服务器 + 自动打开浏览器"""
import http.server
import os
import socketserver
import threading
import webbrowser

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

class Server(socketserver.TCPServer):
    allow_reuse_address = True

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def log_message(self, fmt, *args):
        print(f"[server] {fmt % args}")

def find_free_port(start=8000):
    for port in range(start, start + 20):
        try:
            with Server(("", port), Handler) as test:
                return port
        except OSError:
            continue
    return None

def open_browser(port):
    webbrowser.open(f"http://localhost:{port}/index.html")

if __name__ == "__main__":
    os.chdir(BASE_DIR)
    port = find_free_port()
    if port is None:
        print("没有可用端口，请检查网络占用。")
        raise SystemExit(1)
    try:
        with Server(("", port), Handler) as httpd:
            print(f"🚀 游戏已启动: http://localhost:{port}/index.html")
            print("关闭这个窗口即可停止服务器。")
            threading.Timer(1.0, open_browser, args=(port,)).start()
            httpd.serve_forever()
    except OSError as e:
        print(f"启动失败: {e}")
        raise SystemExit(1)
