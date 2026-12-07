import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  ChevronRight,
  Coins,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Sparkles,
  Upload,
  UserPlus,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLeadGen } from "@/lib/leadgen/store";
import { isMasterAdmin } from "@/lib/leadgen/roles";
import {
  LEAD_CATEGORIES,
  LEAD_SOURCES,
  batchIdFor,
  currentDate,
  fmt,
} from "@/lib/leadgen/data";
import {
  isValidEmail,
  phoneDigits,
  sanitizePersonName,
  validateMemberPhone,
  validateMemberEmail,
  validatePersonName,
} from "@/lib/leadgen/validation";
import { cn } from "@/lib/utils";

export function QuickActionCard({
  icon: Icon,
  title,
  subtitle,
  tone,
  onClick,
}) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-lg border border-transparent bg-muted/60 px-3 py-2.5 text-left transition-all hover:border-border hover:bg-card hover:shadow-card"
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          tone,
        )}
      >
        <Icon className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold">{title}</span>
        <span className="block truncate text-[11px] text-muted-foreground">
          {subtitle}
        </span>
      </span>
      <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
    </button>
  );
}

export function QuickActions({ className }) {
  const [open, setOpen] = useState(null);
  const navigate = useNavigate();
  return (
    <Panel className={className}>
      <PanelHeader
        title="Quick Actions"
        icon={
          <div className="flex size-8 items-center justify-center rounded-lg bg-tint-blue text-tint-blue-foreground">
            <Zap className="size-4" />
          </div>
        }
      />
      <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2 xl:grid-cols-4 min-[1680px]:grid-cols-1">
        <QuickActionCard
          icon={Upload}
          title="Upload Leads"
          subtitle="Import a lead sheet for an RA"
          tone="bg-tint-blue text-tint-blue-foreground"
          onClick={() => setOpen("upload")}
        />
        <QuickActionCard
          icon={Coins}
          title="Allocate Credits"
          subtitle="Top up credits for a BDE"
          tone="bg-tint-violet text-tint-violet-foreground"
          onClick={() => setOpen("allocate")}
        />
        <QuickActionCard
          icon={UserPlus}
          title="Add Team Member"
          subtitle="Invite an RA or BDE"
          tone="bg-tint-green text-tint-green-foreground"
          onClick={() => setOpen("member")}
        />
        <QuickActionCard
          icon={BarChart3}
          title="View Reports & Analytics"
          subtitle="Team and funnel insights"
          tone="bg-tint-amber text-tint-amber-foreground"
          onClick={() => navigate("/reports")}
        />
      </div>
      <UploadLeadsDialog
        open={open === "upload"}
        onOpenChange={(o) => setOpen(o ? "upload" : null)}
      />
      <AllocateCreditsDialog
        open={open === "allocate"}
        onOpenChange={(o) => setOpen(o ? "allocate" : null)}
      />
      <AddMemberDialog
        open={open === "member"}
        onOpenChange={(o) => setOpen(o ? "member" : null)}
      />
    </Panel>
  );
}

function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  onSubmit,
  children,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form
          className="space-y-4"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">{children}</div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit">{submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, htmlFor, children }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

export function UploadLeadsDialog({ open, onOpenChange }) {
  const { state, dispatch } = useLeadGen();
  const researchers = useMemo(
    () =>
      (state.team || [])
        .filter((m) => m?.role === "Research Analyst" && m?.name?.trim())
        .map((m) => m.name.trim()),
    [state.team],
  );
  const [ra, setRa] = useState(researchers[0] ?? "");
  const [source, setSource] = useState("Web");
  const [category, setCategory] = useState(LEAD_CATEGORIES[0]);
  const [file, setFile] = useState(null);
  const [count, setCount] = useState("25");

  useEffect(() => {
    if (open) {
      setFile(null);
      setCount("25");
      setRa((prev) =>
        prev && researchers.includes(prev) ? prev : (researchers[0] ?? ""),
      );
    }
  }, [open, researchers]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Upload Leads"
      description="Add a researcher's lead sheet with assigned category to the review queue."
      submitLabel="Upload to review"
      onSubmit={() => {
        const n = Number(count);
        if (!ra)
          return void toast.error("Add a Research Analyst first");
        if (!file)
          return void toast.error("Choose a CSV or Excel file to upload");
        if (!Number.isInteger(n) || n <= 0 || n > 500)
          return void toast.error("Enter between 1 and 500 records");
        const batchDate = currentDate();
        let seq = 1;
        while (
          (state.batches || []).some(
            (b) => b.id === batchIdFor(ra, batchDate, seq),
          )
        ) {
          seq++;
        }
        const batchId = batchIdFor(ra, batchDate, seq);
        const generatedRows = Array.from({ length: n }, (_, i) => ({
          company: `Company ${i + 1}`,
          contact: `Contact Person ${i + 1}`,
          email: `contact${i + 1}@lead.com`,
          phone: `+91 98765 ${String(10000 + i).slice(1)}`,
          country: "India",
          stateCity: "Telangana / Hyderabad",
          companyAddress: `Plot ${i + 10}, Tech Zone`,
          website: `https://company${i + 1}.com`,
          linkedin: `https://linkedin.com/company/lead${i + 1}`,
          description: `Lead generated in ${category}`,
          source,
          category,
          location: "Hyderabad",
          industry: category,
        }));
        dispatch({
          type: "submitBatch",
          batch: {
            id: batchId,
            fileName: file.name,
            category,
            uploadedOn: batchDate,
            researcher: ra,
            totalRecords: n,
            validRecords: n,
            invalidRecords: 0,
            duplicates: 0,
          },
          rows: generatedRows,
        });
        onOpenChange(false);
        toast.success(`${n} leads added to Pending Review`, {
          description: `${file.name} · ${category} · uploaded for ${ra}`,
        });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Research Analyst">
          <Select value={ra} onValueChange={setRa}>
            <SelectTrigger>
              <SelectValue placeholder="No Research Analyst added yet" />
            </SelectTrigger>
            <SelectContent>
              {researchers.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Category / Vertical">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEAD_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Lead source">
        <Select value={source} onValueChange={(v) => setSource(v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LEAD_SOURCES.map((r) => (
              <SelectItem key={r} value={r}>
                {r}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Lead file" htmlFor="lead-file">
        <label
          htmlFor="lead-file"
          className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed bg-muted/50 px-3 py-3 transition-colors hover:border-primary hover:bg-primary-soft"
        >
          <FileSpreadsheet className="size-6 text-primary" />
          <span className="min-w-0 text-xs">
            <span className="block truncate font-semibold">
              {file ? file.name : "Choose CSV / XLSX file"}
            </span>
            <span className="text-muted-foreground">
              {file
                ? `${(file.size / 1024).toFixed(1)} KB`
                : "Up to 500 records per sheet"}
            </span>
          </span>
        </label>
        <input
          id="lead-file"
          type="file"
          accept=".csv,.xlsx,.xls"
          className="sr-only"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </Field>
      <Field label="Records in sheet" htmlFor="lead-count">
        <Input
          id="lead-count"
          type="number"
          min={1}
          max={500}
          value={count}
          onChange={(e) => setCount(e.target.value)}
        />
      </Field>
    </FormDialog>
  );
}

export function AllocateCreditsDialog({ open, onOpenChange }) {
  const { state, dispatch } = useLeadGen();
  const inactiveNames = new Set(
    (state.team || [])
      .filter(
        (m) =>
          String(m?.status || "Active").toLowerCase() === "inactive" ||
          m?.active === false,
      )
      .map((m) => String(m?.name || "").toLowerCase()),
  );
  const activeBdes = (state.bdes || []).filter(
    (b) => !inactiveNames.has(String(b?.name || "").toLowerCase()),
  );
  const selectableBdes = activeBdes.length > 0 ? activeBdes : state.bdes;
  const [bde, setBde] = useState(selectableBdes[0]?.name ?? "");
  const [amount, setAmount] = useState("100");
  const row = state.bdes.find((b) => b.name === bde);

  useEffect(() => {
    if (open) {
      setBde((prev) =>
        prev && selectableBdes.some((b) => b.name === prev)
          ? prev
          : (selectableBdes[0]?.name ?? ""),
      );
    }
  }, [open, selectableBdes]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Allocate Credits"
      description="Each credit lets a BDE unlock one approved lead."
      submitLabel="Allocate credits"
      onSubmit={() => {
        const n = Number(amount);
        if (!Number.isInteger(n) || n <= 0)
          return void toast.error("Enter a whole number of credits above 0");
        dispatch({ type: "allocate", bde, amount: n });
        onOpenChange(false);
        toast.success(`${fmt(n)} credits allocated to ${bde}`);
      }}
    >
      <Field label="BDE">
        <Select value={bde} onValueChange={setBde}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {selectableBdes.map((b) => (
              <SelectItem key={b.name} value={b.name}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {row && (
        <div className="num grid grid-cols-3 gap-2 rounded-lg bg-muted p-2.5 text-center text-xs">
          <div>
            <div className="font-bold">{fmt(row.allocated)}</div>
            <div className="text-muted-foreground">Allocated</div>
          </div>
          <div>
            <div className="font-bold">{fmt(row.used)}</div>
            <div className="text-muted-foreground">Used</div>
          </div>
          <div>
            <div className="font-bold">{fmt(row.allocated - row.used)}</div>
            <div className="text-muted-foreground">Remaining</div>
          </div>
        </div>
      )}
      <Field label="Credits to add" htmlFor="credit-amount">
        <Input
          id="credit-amount"
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Field>
      <div className="flex gap-1.5">
        {[50, 100, 250, 500].map((n) => (
          <Button
            key={n}
            type="button"
            size="xs"
            variant={amount === String(n) ? "default" : "outline"}
            onClick={() => setAmount(String(n))}
          >
            +{n}
          </Button>
        ))}
      </div>
    </FormDialog>
  );
}

export function AddMemberDialog({
  open,
  onOpenChange,
  defaultRole = "BDE",
  onMemberAdded,
}) {
  const { state, dispatch } = useLeadGen();
  const canCreateSupportAdmin = isMasterAdmin();
  const roleOptions = canCreateSupportAdmin
    ? ["Research Analyst", "BDE", "Support Admin"]
    : ["Research Analyst", "BDE"];
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState(defaultRole);
  const [category, setCategory] = useState("Student/Corporate training");
  const [customCategory, setCustomCategory] = useState("");
  const [status, setStatus] = useState("Active");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [allowDownload, setAllowDownload] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (open) {
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setRole(defaultRole);
      setCategory("Student/Corporate training");
      setCustomCategory("");
      setStatus("Active");
      setPassword("");
      setShowPassword(false);
      setAllowDownload(false);
      setFieldErrors({});
    }
  }, [open, defaultRole]);

  const handleNameChange = (setter, field, label) => (e) => {
    const rawInput = String(e.target.value ?? "");
    const hadDisallowedChars = /[^a-zA-Z\s]/.test(rawInput);
    const val = sanitizePersonName(rawInput);
    setter(val);
    if (hadDisallowedChars) {
      setFieldErrors((prev) => ({
        ...prev,
        [field]: `${label} must contain letters only (no numbers or special characters)`,
      }));
    } else if (val.trim()) {
      const check = validatePersonName(val, label);
      setFieldErrors((prev) => ({
        ...prev,
        [field]: check.valid ? undefined : check.error,
      }));
    } else {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = () => {
    // 1. First Name & Last Name: Mandatory, letters only, and must start with a capital letter (all roles)
    const nameFields = [
      ["firstName", "First Name", firstName],
      ["lastName", "Last Name", lastName],
    ];
    for (const [field, label, value] of nameFields) {
      const check = validatePersonName(value, label);
      if (!check.valid) {
        setFieldErrors((prev) => ({ ...prev, [field]: check.error }));
        return void toast.error(check.error);
      }
    }
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

    // 2. Email / Gmail: Must be in proper @gmail.com format & unique
    const emailResult = validateMemberEmail(email, state.team);
    if (!emailResult.valid) {
      setFieldErrors((prev) => ({ ...prev, email: emailResult.error }));
      return void toast.error(emailResult.error);
    }

    // 3. Mobile Number: Strictly 10 digits starting with 6, 7, 8, or 9, no spaces/letters/special chars, and unique
    const phoneResult = validateMemberPhone(phone, state.team);
    if (!phoneResult.valid) {
      setFieldErrors((prev) => ({ ...prev, phone: phoneResult.error }));
      return void toast.error(phoneResult.error);
    }
    setFieldErrors({});

    // 4. Category Validation (only for BDE role)
    let resolvedCategory = "";
    if (role === "BDE") {
      if (category === "Others" && !customCategory.trim()) {
        return void toast.error("Please enter a custom category name");
      }
      resolvedCategory = category === "Others" ? customCategory.trim() : category;
    }

    // 5. Login Password: Secure initial password
    if (!password.trim()) {
      return void toast.error("Login password is mandatory");
    }
    if (password.trim().length < 6) {
      return void toast.error("Password must be at least 6 characters");
    }

    dispatch({
      type: "addMember",
      member: {
        name: fullName,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: emailResult.email,
        phone: phoneResult.formatted,
        role,
        ...(role === "BDE" && { category: resolvedCategory, department: resolvedCategory }),
        allowDownload: canCreateSupportAdmin ? allowDownload : false,
        status,
        password: password.trim(),
      },
    });

    onOpenChange(false);
    onMemberAdded?.(role);
    const dlSummary = allowDownload
      ? "Direct lead downloads pre-enabled"
      : "Download requires Master approval";
    toast.success(`${fullName} added as ${role}`, {
      description:
        role === "BDE"
          ? `Category: ${resolvedCategory} · ${dlSummary} · Mobile: ${phoneResult.formatted}`
          : `${dlSummary} · Mobile: ${phoneResult.formatted}`,
    });
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add Team Member"
      description={
        canCreateSupportAdmin
          ? "Invite a Research Analyst, BDE, or Support Admin to LeadGen Pro."
          : "Invite a Research Analyst or BDE to LeadGen Pro."
      }
      submitLabel="Add member"
      onSubmit={handleSubmit}
    >
      <Field label="Role">
        <div
          className={cn(
            "grid gap-2",
            canCreateSupportAdmin ? "grid-cols-3" : "grid-cols-2",
          )}
        >
          {roleOptions.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={cn(
                "rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
                role === r
                  ? r === "Support Admin"
                    ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                    : "border-primary bg-primary-soft text-primary"
                  : "hover:bg-muted text-muted-foreground",
              )}
            >
              {r}
            </button>
          ))}
        </div>
        {role === "Support Admin" && (
          <p className="mt-1.5 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-900">
            {allowDownload
              ? "Support Admin oversees both Researchers and BDEs across Admin pages, with direct lead downloads pre-enabled by Master Admin."
              : "Support Admin oversees both Researchers and BDEs across Admin pages, and must request Master Admin permission for lead downloads unless pre-enabled below."}
          </p>
        )}
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="First Name" htmlFor="m-first-name">
          <Input
            id="m-first-name"
            name="new_member_first_name"
            autoComplete="off"
            value={firstName}
            onChange={handleNameChange(setFirstName, "firstName", "First Name")}
            placeholder="e.g. Sandeep"
            className={fieldErrors.firstName ? "border-destructive" : undefined}
          />
          {fieldErrors.firstName && (
            <p className="mt-1 text-[11px] font-medium text-destructive">
              {fieldErrors.firstName}
            </p>
          )}
        </Field>

        <Field label="Last Name" htmlFor="m-last-name">
          <Input
            id="m-last-name"
            name="new_member_last_name"
            autoComplete="off"
            value={lastName}
            onChange={handleNameChange(setLastName, "lastName", "Last Name")}
            placeholder="e.g. Rao"
            className={fieldErrors.lastName ? "border-destructive" : undefined}
          />
          {fieldErrors.lastName && (
            <p className="mt-1 text-[11px] font-medium text-destructive">
              {fieldErrors.lastName}
            </p>
          )}
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Email / Gmail" htmlFor="m-email">
          <Input
            id="m-email"
            name="new_member_email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => {
              const val = e.target.value;
              setEmail(val);
              if (!val.trim()) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
                return;
              }
              const check = validateMemberEmail(val, state.team);
              setFieldErrors((prev) => ({
                ...prev,
                email: check.valid ? undefined : check.error,
              }));
            }}
            placeholder="name@gmail.com"
            className={cn(fieldErrors.email && "border-destructive")}
          />
          {fieldErrors.email ? (
            <p className="mt-1 text-[10px] font-medium text-destructive">
              {fieldErrors.email}
            </p>
          ) : (
            <p className="mt-1 text-[10px] text-muted-foreground">
              Mandatory @gmail.com address (e.g. user@gmail.com)
            </p>
          )}
        </Field>
        <Field label="Mobile Number" htmlFor="m-phone">
          <div className="flex items-stretch">
            <span
              className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-2 text-xs font-semibold text-muted-foreground select-none"
              title="Country code (+91)"
            >
              +91
            </span>
            <Input
              id="m-phone"
              name="new_member_phone"
              type="tel"
              autoComplete="off"
              inputMode="numeric"
              value={phone}
              maxLength={10}
              onKeyDown={(e) => {
                if (e.ctrlKey || e.metaKey || e.altKey) return;
                const allowedKeys = [
                  "Backspace",
                  "Delete",
                  "Tab",
                  "Escape",
                  "Enter",
                  "ArrowLeft",
                  "ArrowRight",
                  "ArrowUp",
                  "ArrowDown",
                  "Home",
                  "End",
                ];
                if (allowedKeys.includes(e.key)) return;
                if (e.key === " ") {
                  e.preventDefault();
                  setFieldErrors((prev) => ({
                    ...prev,
                    phone: "Spaces are not allowed in mobile number",
                  }));
                  return;
                }
                if (/[a-zA-Z]/.test(e.key)) {
                  e.preventDefault();
                  setFieldErrors((prev) => ({
                    ...prev,
                    phone: "Mobile number cannot contain alphabets",
                  }));
                  return;
                }
                if (!/^\d$/.test(e.key)) {
                  e.preventDefault();
                  setFieldErrors((prev) => ({
                    ...prev,
                    phone: "Special characters are not allowed in mobile number",
                  }));
                  return;
                }
                const selStart = e.currentTarget.selectionStart ?? 0;
                const selEnd = e.currentTarget.selectionEnd ?? 0;
                const selectionLen = selEnd - selStart;
                if (phone.length - selectionLen >= 10) {
                  e.preventDefault();
                  setFieldErrors((prev) => ({
                    ...prev,
                    phone: "Mobile number must consist of exactly 10 digits",
                  }));
                  return;
                }
                const nextVal =
                  phone.slice(0, selStart) + e.key + phone.slice(selEnd);
                if (nextVal.length > 0 && !/^[6-9]/.test(nextVal)) {
                  e.preventDefault();
                  setFieldErrors((prev) => ({
                    ...prev,
                    phone: "Mobile number must start with 6, 7, 8, or 9",
                  }));
                }
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData("text") ?? "";
                const selStart = e.currentTarget.selectionStart ?? 0;
                const selEnd = e.currentTarget.selectionEnd ?? 0;
                const nextVal =
                  phone.slice(0, selStart) + pasted + phone.slice(selEnd);
                const digitsOnly = nextVal.replace(/\D/g, "");
                if (
                  /[^0-9]/.test(pasted) ||
                  (digitsOnly.length > 0 && !/^[6-9]/.test(digitsOnly))
                ) {
                  e.preventDefault();
                  setFieldErrors((prev) => ({
                    ...prev,
                    phone:
                      digitsOnly.length > 0 && !/^[6-9]/.test(digitsOnly)
                        ? "Mobile number must start with 6, 7, 8, or 9"
                        : "Mobile number must contain digits only",
                  }));
                }
              }}
              onChange={(e) => {
                const rawVal = String(e.target.value ?? "");
                const digitsOnly = rawVal.replace(/\D/g, "");
                if (digitsOnly.length > 0 && !/^[6-9]/.test(digitsOnly)) {
                  const stripped = digitsOnly.replace(/^[0-5]+/, "").slice(0, 10);
                  setPhone(stripped);
                  setFieldErrors((prev) => ({
                    ...prev,
                    phone: "Mobile number must start with 6, 7, 8, or 9",
                  }));
                  return;
                }
                const val = digitsOnly.slice(0, 10);
                setPhone(val);
                if (!val) {
                  setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                  return;
                }
                const check = validateMemberPhone(val, state.team);
                setFieldErrors((prev) => ({
                  ...prev,
                  phone: check.valid ? undefined : check.error,
                }));
              }}
              placeholder="e.g. 9876543210"
              className={cn(
                "rounded-l-none",
                fieldErrors.phone && "border-destructive",
              )}
            />
          </div>
          {fieldErrors.phone ? (
            <p className="mt-1 text-[10px] font-medium text-destructive">
              {fieldErrors.phone}
            </p>
          ) : (
            <p className="mt-1 text-[10px] text-muted-foreground">
              10 digits only starting with 6, 7, 8, or 9
            </p>
          )}
        </Field>
      </div>

      {role === "BDE" ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category" htmlFor="m-category">
            <Select
              value={category}
              onValueChange={(val) => {
                setCategory(val);
                if (val !== "Others") setCustomCategory("");
              }}
            >
              <SelectTrigger id="m-category">
                <SelectValue placeholder="Select Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Student/Corporate training">
                  Student/Corporate training
                </SelectItem>
                <SelectItem value="Health camp">Health camp</SelectItem>
                <SelectItem value="Health insurance">
                  Health insurance
                </SelectItem>
                <SelectItem value="Corporate firm">Corporate firm</SelectItem>
                <SelectItem value="Others">Others</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field label="Status" htmlFor="m-status">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="m-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      ) : (
        <Field label="Status" htmlFor="m-status">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger id="m-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Active">Active</SelectItem>
              <SelectItem value="Inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      )}

      {role === "BDE" && category === "Others" && (
        <Field label="Custom Category" htmlFor="m-custom-category">
          <Input
            id="m-custom-category"
            value={customCategory}
            onChange={(e) => setCustomCategory(e.target.value)}
            placeholder="Type custom category (e.g. Fintech, Real Estate, Retail)"
            autoFocus
          />
          <p className="mt-1 text-[10px] text-muted-foreground">
            Enter the custom domain or vertical category for this team member.
          </p>
        </Field>
      )}

      <Field label="Login Password" htmlFor="m-password">
        <div className="relative">
          <Input
            id="m-password"
            name="new_member_password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Secure initial password"
            className="pr-24"
          />
          <div className="absolute inset-y-0 right-0 flex items-center gap-1 pr-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              onClick={() => setShowPassword(!showPassword)}
              title={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="size-3.5" />
              ) : (
                <Eye className="size-3.5" />
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px] font-medium text-muted-foreground hover:text-primary"
              onClick={() => {
                const randomPwd =
                  "Pass@" + Math.random().toString(36).slice(-6) + "!";
                setPassword(randomPwd);
                setShowPassword(true);
                toast.info("Generated initial secure password");
              }}
              title="Generate secure password"
            >
              <Sparkles className="mr-1 size-3" />
              Gen
            </Button>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Secure initial password for employee's first sign in.
        </p>
      </Field>

      {canCreateSupportAdmin && (
        <label
          htmlFor="m-allow-download"
          className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 transition-colors hover:bg-muted/70"
        >
          <Checkbox
            id="m-allow-download"
            checked={allowDownload}
            onCheckedChange={(checked) => setAllowDownload(Boolean(checked))}
            className="mt-0.5"
          />
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              Enable Lead Download Permission
            </div>
            <p className="text-[11px] text-muted-foreground leading-snug">
              Pre-approve direct lead downloads so this {role} does not need to
              request Master Admin approval each time.
            </p>
          </div>
        </label>
      )}
    </FormDialog>
  );
}
