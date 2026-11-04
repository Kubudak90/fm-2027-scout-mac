# -*- coding: utf-8 -*-
"""
macOS Live Memory Scanner for Football Manager 2027
Utilizes Mach kernel APIs (task_for_pid, mach_vm_read_overwrite)
"""
import ctypes
import os
import subprocess
from typing import Dict, Any, Optional

# Load libSystem for macOS Mach kernel calls
try:
    libsystem = ctypes.CDLL("/usr/lib/libSystem.B.dylib")
    mach_task_self = libsystem.mach_task_self
    mach_task_self.restype = ctypes.c_uint32
except Exception:
    libsystem = None
    mach_task_self = None


class MacMemoryReader:
    """Manages process inspection and live memory reading on macOS."""

    KNOWN_PROCESS_NAMES = [
        ("Football Manager 2027", False),
        ("Football Manager 27", False),
        ("fm27", True),
        ("Football Manager 2026", False),
        ("fm26", True),
        ("fm", True),
    ]

    def __init__(self):
        self.pid: Optional[int] = None
        self.task_port: Optional[int] = None
        self.process_name: Optional[str] = None
        self.is_connected: bool = False
        self.has_root_privilege: bool = (os.geteuid() == 0)

    def find_fm_process(self) -> Optional[Dict[str, Any]]:
        """Finds running Football Manager process using ps executable paths."""
        own_pid = os.getpid()
        try:
            out = subprocess.check_output(["ps", "-axo", "pid=,comm="], text=True)
            for line in out.splitlines():
                parts = line.strip().split(None, 1)
                if len(parts) != 2 or not parts[0].isdigit():
                    continue
                pid_val = int(parts[0])
                if pid_val == own_pid:
                    continue
                comm = parts[1].strip()
                base_exe = os.path.basename(comm)
                for name, exact in self.KNOWN_PROCESS_NAMES:
                    if exact and base_exe == name:
                        self.pid = pid_val
                        self.process_name = name
                        return {"pid": self.pid, "name": name, "running": True}
                    elif not exact and (name in comm or name == base_exe):
                        self.pid = pid_val
                        self.process_name = name
                        return {"pid": self.pid, "name": name, "running": True}
        except Exception:
            pass

        self.pid = None
        self.process_name = None
        return None

    def attempt_connect(self) -> Dict[str, Any]:
        """
        Attempts to acquire Mach task port for the running process.
        On macOS, task_for_pid requires root or com.apple.security.get-task-allow entitlement.
        """
        proc = self.find_fm_process()
        if not proc:
            return {
                "status": "not_running",
                "connected": False,
                "message": "Football Manager 2027 şu anda çalışmıyor. Oyunu açtıktan sonra tekrar deneyin veya kayıt dosyası yükleyin."
            }

        if not libsystem:
            return {
                "status": "error",
                "connected": False,
                "message": "macOS Mach kütüphanesi yüklenemedi."
            }

        task = ctypes.c_uint32()
        self_task = mach_task_self()
        ret = libsystem.task_for_pid(self_task, ctypes.c_int(self.pid), ctypes.byref(task))

        if ret == 0:
            self.task_port = task.value
            self.is_connected = True
            return {
                "status": "connected",
                "connected": True,
                "pid": self.pid,
                "process_name": self.process_name,
                "message": f"FM 2027 sürecine (PID: {self.pid}) canlı Mach portu ile bağlanıldı!"
            }
        else:
            self.is_connected = False
            return {
                "status": "permission_denied",
                "connected": False,
                "pid": self.pid,
                "process_name": self.process_name,
                "return_code": ret,
                "message": (
                    f"FM 2027 açık (PID: {self.pid}), ancak macOS Güvenlik Katmanı (SIP/Hardened Runtime) "
                    "canlı bellek okuma için 'sudo' gerektiriyor. Doğrudan ve izin gerektirmeyen 'Oyun Kaydı Yükle' "
                    "modunu kullanabilir veya arka uç servisini 'sudo ./run.sh' ile başlatabilirsiniz."
                )
            }

    def read_bytes(self, address: int, size: int) -> Optional[bytes]:
        """Reads raw bytes from target process memory."""
        if not self.is_connected or not self.task_port:
            return None

        buf = (ctypes.c_char * size)()
        read_size = ctypes.c_size_t(0)

        # mach_vm_read_overwrite
        ret = libsystem.mach_vm_read_overwrite(
            ctypes.c_uint32(self.task_port),
            ctypes.c_uint64(address),
            ctypes.c_size_t(size),
            ctypes.cast(buf, ctypes.c_void_p),
            ctypes.byref(read_size)
        )

        if ret == 0 and read_size.value == size:
            return bytes(buf)
        return None
