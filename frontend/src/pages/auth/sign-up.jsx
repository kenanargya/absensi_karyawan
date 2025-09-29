// src/pages/auth/sign-up.jsx
import {
  Input,
  Button,
  Typography,
  Select,
  Option,
} from "@material-tailwind/react";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import api from "@/api/client";

export function SignUp() {
  const nav = useNavigate();
  const [employeeId, setEmployeeId] = useState("");
  const [username, setUsername]   = useState("");
  const [password, setPassword]   = useState("");
  const [role, setRole]           = useState(1); // 1=EMP, 2=HR
  const [loading, setLoading]     = useState(false);
  const [err, setErr]             = useState("");
  const [ok, setOk]               = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setOk("");

    if (!employeeId || !username || !password) {
      setErr("employee_id, username, password wajib diisi");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        employee_id: Number(employeeId),
        username,
        password,
      };
      if (Number(role) === 2) payload.role = 2; // hanya kirim kalau HR

      await api.post("/auth/register", payload);

      setOk("Registrasi berhasil. Silakan login.");
      setTimeout(() => nav("/auth/sign-in", { replace: true }), 800);
    } catch (e) {
      setErr(
        e?.response?.data?.message ||
          e?.response?.data?.errors?.[0] ||
          "Gagal registrasi"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="m-8 flex">
      <div className="w-2/5 h-full hidden lg:block">
        <img src="/img/pattern.png" className="h-full w-full object-cover rounded-3xl" />
      </div>

      <div className="w-full lg:w-3/5 flex flex-col items-center justify-center">
        <div className="text-center">
          <Typography variant="h2" className="font-bold mb-4">
            Join Us Today
          </Typography>
          <Typography variant="paragraph" color="blue-gray" className="text-lg font-normal">
            Masukkan data untuk registrasi (employee_id, username, password).
          </Typography>
        </div>

        <form onSubmit={submit} className="mt-8 mb-2 mx-auto w-80 max-w-screen-lg lg:w-1/2">
          <div className="mb-1 flex flex-col gap-6">
            <Typography variant="small" color="blue-gray" className="-mb-3 font-medium">
              Role
            </Typography>
            <Select
              label="Pilih Role"
              value={String(role)}
              onChange={(val) => setRole(Number(val))}
            >
              <Option value="1">Employee</Option>
              <Option value="2">HR (Admin)</Option>
            </Select>

            <Typography variant="small" color="blue-gray" className="-mb-3 font-medium">
              Employee ID
            </Typography>
            <Input
              type="number"
              size="lg"
              placeholder="contoh: 1 (harus ada di tabel employees)"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="!border-t-blue-gray-200 focus:!border-t-gray-900"
              labelProps={{ className: "before:content-none after:content-none" }}
            />

            <Typography variant="small" color="blue-gray" className="-mb-3 font-medium">
              Username
            </Typography>
            <Input
              size="lg"
              placeholder="rama.emp"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="!border-t-blue-gray-200 focus:!border-t-gray-900"
              labelProps={{ className: "before:content-none after:content-none" }}
            />

            <Typography variant="small" color="blue-gray" className="-mb-3 font-medium">
              Password
            </Typography>
            <Input
              type="password"
              size="lg"
              placeholder="********"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="!border-t-blue-gray-200 focus:!border-t-gray-900"
              labelProps={{ className: "before:content-none after:content-none" }}
            />
          </div>

          {err && <p className="mt-2 text-red-500">{err}</p>}
          {ok  && <p className="mt-2 text-green-600">{ok}</p>}

          <Button type="submit" className="mt-6" fullWidth disabled={loading}>
            {loading ? "Registering..." : "REGISTER NOW"}
          </Button>

          <Typography variant="paragraph" className="text-center text-blue-gray-500 font-medium mt-4">
            Already have an account?
            <Link to="/auth/sign-in" className="text-gray-900 ml-1">Sign in</Link>
          </Typography>

          <p className="mt-3 text-xs text-gray-500">
            * <b>employee_id</b> harus sudah ada di tabel <code>employees</code>
            &nbsp;(mis. 1: Rama, 2: Siti). Kalau mau bebas isi, buat dulu record
            employee-nya di menu Admin Employees.
          </p>
        </form>
      </div>
    </section>
  );
}

export default SignUp;
