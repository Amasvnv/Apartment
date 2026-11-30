import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Modal,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Tooltip
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  IconAlertTriangle,
  IconBrandWhatsapp,
  IconCalendar,
  IconCalendarMonth,
  IconCheck,
  IconDots,
  IconEdit,
  IconInbox,
  IconMessage,
  IconMessageCircle,
  IconPhone,
  IconPlus,
  IconPrinter,
  IconSearch,
  IconSend,
  IconTrash
} from "@tabler/icons-react";
import { useMemo, useState, type ReactNode } from "react";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../auth/auth";
import { useStore } from "../data/store";
import type { DeliveryChannel, DeliveryRecord } from "../data/types";
import { logActivity } from "../lib/dataOps";
import { monthKey, monthLabel } from "../lib/format";

const CHANNELS: Record<DeliveryChannel, { label: string; color: string; hex: string; icon: ReactNode }> = {
  whatsapp: { label: "WhatsApp", color: "green", hex: "#1FA855", icon: <IconBrandWhatsapp size={18} /> },
  line: { label: "LINE", color: "teal", hex: "#06A94D", icon: <IconMessageCircle size={18} /> },
  sms: { label: "SMS", color: "blue", hex: "#1B6FD6", icon: <IconMessage size={18} /> },
  call: { label: "ໂທແຈ້ງ", color: "cyan", hex: "#0EA5C6", icon: <IconPhone size={18} /> },
  print: { label: "ໃບພິມ", color: "gray", hex: "#64748B", icon: <IconPrinter size={18} /> },
  other: { label: "ອື່ນໆ", color: "gray", hex: "#94A3B8", icon: <IconDots size={18} /> }
};

const GRADIENTS = {
  blue:
    "radial-gradient(120% 110% at 88% -18%, rgba(255,255,255,0.3), transparent 62%), linear-gradient(142deg, #1663c4 0%, #2f83e8 55%, #63a9ff 100%)",
  green:
    "radial-gradient(120% 110% at 88% -18%, rgba(255,255,255,0.3), transparent 62%), linear-gradient(142deg, #0e7c5a 0%, #12a06a 52%, #43cf9b 100%)",
  navy:
    "radial-gradient(120% 110% at 88% -18%, rgba(255,255,255,0.26), transparent 62%), linear-gradient(142deg, #123a63 0%, #245c98 55%, #3a86c9 100%)"
} as const;

const todayISO = () => new Date().toISOString().slice(0, 10);

const partsOf = (key: string) => {
  const [year, month] = key.split("-").map(Number);
  return {
    year: Number.isFinite(year) && year > 0 ? year : new Date().getFullYear(),
    month: Number.isFinite(month) && month >= 1 && month <= 12 ? month : 1
  };
};

const emptyRecord = (period: string): DeliveryRecord => ({
  id: "",
  room: "",
  tenant: "",
  phone: "",
  date: todayISO(),
  ...partsOf(period),
  channel: "whatsapp",
  note: ""
});

const showDate = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value || "—";
};

export default function Deliveries() {
  const { data, update, month } = useStore();
  const { canEdit, canDelete } = useAuth();
  const deliveries = useMemo(() => data.settings.deliveries || [], [data.settings.deliveries]);
  const [opened, setOpened] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [period, setPeriod] = useState(() => monthKey(month.year, month.month));
  const [form, setForm] = useState<DeliveryRecord>(() => emptyRecord(monthKey(month.year, month.month)));
  const [query, setQuery] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<DeliveryRecord | null>(null);

  const periodOptions = useMemo(() => {
    const keys = new Set<string>();
    data.invoices.forEach((invoice) => keys.add(monthKey(invoice.year, invoice.month)));
    deliveries.forEach((item) => {
      if (item.year && item.month) keys.add(monthKey(item.year, item.month));
    });
    keys.add(period);
    return [...keys]
      .sort((a, b) => b.localeCompare(a))
      .map((key) => {
        const { year, month: m } = partsOf(key);
        return { value: key, label: monthLabel(m, year) };
      });
  }, [data.invoices, deliveries, period]);

  const periodInvoices = useMemo(
    () => data.invoices.filter((invoice) => monthKey(invoice.year, invoice.month) === period),
    [data.invoices, period]
  );

  const scoped = useMemo(
    () => deliveries.filter((item) => monthKey(item.year, item.month) === period),
    [deliveries, period]
  );

  const deliveredRooms = useMemo(() => new Set(scoped.map((item) => String(item.room))), [scoped]);
  const pending = periodInvoices.filter((invoice) => !deliveredRooms.has(String(invoice.room)));
  const deliveredCount = periodInvoices.filter((invoice) => deliveredRooms.has(String(invoice.room))).length;
  const percent = periodInvoices.length ? Math.round((deliveredCount / periodInvoices.length) * 100) : 0;

  const list = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return [...scoped]
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)))
      .filter(
        (item) =>
          !keyword ||
          String(item.room).includes(keyword) ||
          item.tenant.toLowerCase().includes(keyword) ||
          String(item.phone).replace(/\s+/g, "").includes(keyword.replace(/\s+/g, ""))
      );
  }, [scoped, query]);

  const stats = [
    {
      label: "ສົ່ງແລ້ວ",
      value: String(scoped.length),
      note: `ໃນເດືອນ ${monthLabel(partsOf(period).month, partsOf(period).year)}`,
      icon: <IconCheck size={14} />,
      gradient: GRADIENTS.green,
      shadow: "rgba(18,160,106,0.45)"
    },
    {
      label: "ຍັງບໍ່ໄດ້ສົ່ງ",
      value: String(pending.length),
      note: pending.length
        ? `ຫ້ອງ ${pending.slice(0, 4).map((invoice) => invoice.room).join(", ")}${pending.length > 4 ? "…" : ""}`
        : "ສົ່ງຄົບແລ້ວ",
      icon: <IconSend size={14} />,
      gradient: GRADIENTS.blue,
      shadow: "rgba(27,111,214,0.45)"
    },
    {
      label: "ຄວາມຄືບໜ້າ",
      value: `${percent}%`,
      note: `${deliveredCount}/${periodInvoices.length} ໃບບິນ`,
      icon: <IconCalendarMonth size={14} />,
      gradient: GRADIENTS.navy,
      shadow: "rgba(18,58,99,0.5)"
    }
  ];

  const roomOptions = useMemo(
    () => data.rooms.map((room) => ({ value: room.no, label: `ຫ້ອງ ${room.no}` })),
    [data.rooms]
  );

  const channelOptions = (Object.keys(CHANNELS) as DeliveryChannel[]).map((key) => ({
    value: key,
    label: CHANNELS[key].label
  }));

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyRecord(period));
    setOpened(true);
  };

  const openEdit = (record: DeliveryRecord) => {
    setEditingId(record.id);
    setForm({ ...record });
    setOpened(true);
  };

  const pickRoom = (value: string | null) => {
    const room = String(value || "");
    const tenant = data.tenants.find((item) => String(item.room) === room);
    const roomRow = data.rooms.find((item) => String(item.no) === room);
    setForm((current) => ({
      ...current,
      room,
      tenant: tenant?.name || roomRow?.tenant || "",
      phone: tenant?.phone || roomRow?.phone || ""
    }));
  };

  const submit = () => {
    if (!form.room || !form.phone.trim()) return;
    const record: DeliveryRecord = {
      ...form,
      id: editingId || form.id || `DL-${Date.now().toString().slice(-8)}`,
      room: String(form.room),
      tenant: form.tenant.trim(),
      phone: form.phone.trim(),
      date: form.date || todayISO(),
      note: form.note.trim()
    };
    update((draft) => {
      const records = Array.isArray(draft.settings.deliveries) ? draft.settings.deliveries : [];
      const index = records.findIndex((item) => item.id === record.id);
      if (index >= 0) records[index] = record;
      else records.push(record);
      draft.settings.deliveries = records;
      logActivity(
        draft,
        "deliveries",
        editingId ? "ແກ້ໄຂການສົ່ງໃບບິນ" : "ບັນທຶກການສົ່ງໃບບິນ",
        `ຫ້ອງ ${record.room} · ${record.phone} · ${monthLabel(record.month, record.year)}`
      );
    });
    setOpened(false);
    notifications.show({
      position: "bottom-right",
      color: "teal",
      radius: "lg",
      withBorder: true,
      title: editingId ? "ແກ້ໄຂສຳເລັດ" : "ບັນທຶກສຳເລັດ",
      message: `ຫ້ອງ ${record.room} · ${record.phone}`
    });
  };

  const confirmRemove = () => {
    const record = confirmTarget;
    if (!record) return;
    update((draft) => {
      draft.settings.deliveries = (draft.settings.deliveries || []).filter((item) => item.id !== record.id);
      logActivity(draft, "deliveries", "ລຶບການສົ່ງໃບບິນ", `ຫ້ອງ ${record.room} · ${record.phone}`);
    });
    setConfirmTarget(null);
    notifications.show({
      position: "bottom-right",
      color: "red",
      radius: "lg",
      withBorder: true,
      title: "ລຶບສຳເລັດ",
      message: `ຫ້ອງ ${record.room}`
    });
  };

  return (
    <Stack gap="lg" pb="xl">
      <PageHeader
        title="ສົ່ງໃບບິນໃຫ້ລູກຄ້າ"
        subtitle="ບັນທຶກການສົ່ງໃບບິນ: ວັນທີ, ເບີໂທ ແລະ ຫ້ອງ"
        actions={
          canEdit("invoices") ? (
            <Button className="btn-grad" leftSection={<IconPlus size={16} />} onClick={openAdd}>
              ບັນທຶກການສົ່ງ
            </Button>
          ) : null
        }
      />

      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
        {stats.map((item) => (
          <Box
            key={item.label}
            className="tile lift rep-stat"
            style={{ background: item.gradient, boxShadow: `0 18px 34px -26px ${item.shadow}` }}
          >
            <Group justify="space-between" align="flex-start" wrap="nowrap" gap={8}>
              <Text className="tile-label">{item.label}</Text>
              <Box className="spend-ico">{item.icon}</Box>
            </Group>
            <Text className="tile-value tnum rep-stat-value" mt={10}>
              {item.value}
            </Text>
            <Text className="tile-note" mt={6}>
              {item.note}
            </Text>
          </Box>
        ))}
      </SimpleGrid>

      <Box className="surface rep-toolbar">
        <Group gap="sm" w={{ base: "100%", sm: "auto" }} wrap="wrap">
          <Select
            leftSection={<IconCalendarMonth size={15} />}
            data={periodOptions}
            value={period}
            onChange={(value) => value && setPeriod(value)}
            radius="xl"
            allowDeselect={false}
            w={{ base: "100%", sm: 210 }}
          />
          <TextInput
            placeholder="ຄົ້ນຫາ ຫ້ອງ / ຊື່ / ເບີໂທ"
            leftSection={<IconSearch size={15} />}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            radius="xl"
            w={{ base: "100%", sm: 260 }}
          />
        </Group>
      </Box>

      <Stack gap={10}>
        <Group justify="space-between" gap="sm" wrap="wrap">
          <Group gap={8}>
            <Text fw={600} c="var(--text-strong)">
              ລາຍງານການສົ່ງໃບບິນ
            </Text>
            <Badge variant="light" radius="xl">
              {list.length}
            </Badge>
          </Group>
          <Text size="xs" c="var(--text-muted)">
            ຮຽງຕາມວັນທີສົ່ງໃໝ່ສຸດ
          </Text>
        </Group>

        {list.map((record) => {
          const channel = CHANNELS[record.channel] || CHANNELS.other;
          return (
            <Box key={record.id} className="rep-row lift">
              <Box
                className="rep-ico"
                style={{
                  color: channel.hex,
                  background: `color-mix(in srgb, ${channel.hex} 13%, transparent)`
                }}
              >
                {channel.icon}
              </Box>

              <Box className="rep-main">
                <Text className="rep-title" fw={600} c="var(--text-strong)">
                  {record.tenant || `ຫ້ອງ ${record.room || "—"}`}
                </Text>
                <Text size="xs" c="var(--text-muted)" mt={2}>
                  ຫ້ອງ {record.room || "—"} ·{" "}
                  <a
                    href={`tel:${String(record.phone).replace(/\s+/g, "")}`}
                    style={{ color: "var(--brand)", fontWeight: 600 }}
                  >
                    {record.phone || "—"}
                  </a>{" "}
                  · {showDate(record.date)}
                  {record.note ? ` · ${record.note}` : ""}
                </Text>
              </Box>

              <Group className="rep-meta" gap={8}>
                <span className="rep-chip">{monthLabel(record.month, record.year)}</span>
                <Badge variant="light" color={channel.color} radius="xl" size="sm">
                  {channel.label}
                </Badge>
                <Group gap={2} wrap="nowrap" className="rep-actions">
                  <Tooltip label="ແກ້ໄຂ">
                    <ActionIcon
                      variant="subtle"
                      color="brand"
                      radius="xl"
                      disabled={!canEdit("invoices")}
                      onClick={() => openEdit(record)}
                    >
                      <IconEdit size={16} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label="ລຶບ">
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      radius="xl"
                      disabled={!canDelete("invoices")}
                      onClick={() => setConfirmTarget(record)}
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              </Group>
            </Box>
          );
        })}

        {!list.length ? (
          <Box className="surface rep-empty">
            <Box className="rep-ico rep-ico--empty">
              <IconInbox size={20} />
            </Box>
            <Text fw={600} c="var(--text-strong)" mt="sm">
              ຍັງບໍ່ມີການບັນທຶກສົ່ງໃບບິນ
            </Text>
            <Text size="xs" c="var(--text-muted)" mt={4}>
              ກົດ "ບັນທຶກການສົ່ງ" ເພື່ອເພີ່ມລາຍການ ຫຼື ລອງປ່ຽນເດືອນ/ຄຳຄົ້ນຫາ
            </Text>
          </Box>
        ) : null}
      </Stack>

      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        size="lg"
        centered
        radius="lg"
        title={editingId ? "ແກ້ໄຂການສົ່ງໃບບິນ" : "ບັນທຶກການສົ່ງໃບບິນ"}
        classNames={{ content: "del-modal", header: "del-modal-header", body: "del-modal-body" }}
      >
        <Stack gap="md">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            <Select
              label="ຫ້ອງ"
              placeholder="ເລືອກຫ້ອງ"
              data={roomOptions}
              value={form.room || null}
              onChange={pickRoom}
              searchable
              required
            />
            <Select
              label="ຊ່ອງທາງທີ່ສົ່ງ"
              data={channelOptions}
              value={form.channel}
              onChange={(value) =>
                setForm((current) => ({ ...current, channel: (value as DeliveryChannel) || "whatsapp" }))
              }
              allowDeselect={false}
            />
            <TextInput
              label="ຊື່ຜູ້ເຊົ່າ"
              placeholder="ຊື່ລູກຄ້າ"
              value={form.tenant}
              onChange={(event) => setForm((current) => ({ ...current, tenant: event.currentTarget.value }))}
            />
            <TextInput
              label="ເບີໂທ"
              placeholder="020 …"
              leftSection={<IconPhone size={15} />}
              value={form.phone}
              onChange={(event) => setForm((current) => ({ ...current, phone: event.currentTarget.value }))}
              required
            />
            <TextInput
              type="date"
              label="ວັນທີສົ່ງ"
              leftSection={<IconCalendar size={15} />}
              value={form.date}
              onChange={(event) => setForm((current) => ({ ...current, date: event.currentTarget.value }))}
              required
            />
            <Select
              label="ເດືອນຂອງໃບບິນ"
              leftSection={<IconCalendarMonth size={15} />}
              data={periodOptions}
              value={monthKey(form.year, form.month)}
              onChange={(value) => value && setForm((current) => ({ ...current, ...partsOf(value) }))}
              allowDeselect={false}
            />
          </SimpleGrid>
          <Textarea
            label="ໝາຍເຫດ"
            placeholder="ເຊັ່ນ: ສົ່ງທາງ WhatsApp ແລ້ວ ລູກຄ້າອ່ານແລ້ວ"
            autosize
            minRows={2}
            maxRows={4}
            value={form.note}
            onChange={(event) => setForm((current) => ({ ...current, note: event.currentTarget.value }))}
          />
          <Group justify="space-between" gap="sm" wrap="wrap" className="del-form-foot">
            <Text size="xs" c="var(--text-muted)">
              ເລືອກຫ້ອງແລ້ວ ຊື່ ແລະ ເບີໂທຈະຖືກເຕີມໃຫ້ອັດຕະໂນມັດ
            </Text>
            <Group gap={10} wrap="nowrap">
              <Button variant="default" radius="xl" onClick={() => setOpened(false)}>
                ຍົກເລີກ
              </Button>
              <Button
                className="btn-grad"
                radius="xl"
                leftSection={<IconSend size={16} />}
                onClick={submit}
                disabled={!form.room || !form.phone.trim()}
              >
                ບັນທຶກ
              </Button>
            </Group>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={!!confirmTarget}
        onClose={() => setConfirmTarget(null)}
        centered
        size={420}
        radius={20}
        title="ລຶບລາຍການສົ່ງໃບບິນ?"
      >
        <Stack gap="md">
          <Group gap={12} align="flex-start" wrap="nowrap">
            <IconAlertTriangle size={22} color="#e5484d" />
            <Text size="sm" c="var(--text-body)">
              ລຶບແລ້ວຈະບໍ່ສາມາດກູ້ຄືນໄດ້
              {confirmTarget
                ? ` — ຫ້ອງ ${confirmTarget.room} · ${confirmTarget.phone} · ${showDate(confirmTarget.date)}`
                : ""}
            </Text>
          </Group>
          <Group justify="flex-end" gap={10}>
            <Button variant="default" radius="xl" onClick={() => setConfirmTarget(null)}>
              ຍົກເລີກ
            </Button>
            <Button color="red" radius="xl" leftSection={<IconTrash size={16} />} onClick={confirmRemove}>
              ລຶບ
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
