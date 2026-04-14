import React from 'react';
import {
  App,
  Button,
  Calendar,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import solarlunar from 'solarlunar';

const { Title, Text } = Typography;

interface CalendarNoteMap {
  [dateKey: string]: string;
}

interface AttentionRangeItem {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  color: string;
}

interface AttentionRangeFormValues {
  title: string;
  period: [Dayjs, Dayjs];
}

const YEAR_NOTE_STORAGE_KEY = 'qlptt-year-calendar-notes';
const YEAR_ATTENTION_RANGE_STORAGE_KEY = 'qlptt-year-calendar-attention-ranges';

const ATTENTION_COLORS = ['#ef4444', '#f97316', '#eab308', '#14b8a6', '#3b82f6', '#9333ea'];

const monthItems = Array.from({ length: 12 }, (_, index) => index);

const getLunarInfo = (value: Dayjs) => {
  const result = solarlunar.solar2lunar(value.year(), value.month() + 1, value.date());
  return result === -1 ? null : result;
};

const getLunarLabel = (value: Dayjs) => {
  const lunar = getLunarInfo(value);
  if (!lunar) {
    return 'Không có dữ liệu âm lịch';
  }

  return `${lunar.lDay}/${lunar.lMonth}${lunar.isLeap ? ' nhuận' : ''}`;
};

const YearCalendarPage: React.FC = () => {
  const { message } = App.useApp();
  const [year, setYear] = React.useState(dayjs().year());
  const [notes, setNotes] = React.useState<CalendarNoteMap>({});
  const [attentionRanges, setAttentionRanges] = React.useState<AttentionRangeItem[]>([]);
  const [selectedDate, setSelectedDate] = React.useState<Dayjs | null>(null);
  const [open, setOpen] = React.useState(false);
  const [openRangeModal, setOpenRangeModal] = React.useState(false);
  const [form] = Form.useForm<{ note: string }>();
  const [rangeForm] = Form.useForm<AttentionRangeFormValues>();

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(YEAR_NOTE_STORAGE_KEY);
      if (raw) {
        setNotes(JSON.parse(raw));
      }
    } catch {
      setNotes({});
    }

    try {
      const raw = localStorage.getItem(YEAR_ATTENTION_RANGE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AttentionRangeItem[];
        if (Array.isArray(parsed)) {
          const validated = parsed.filter(
            (item) => item?.id && item?.title && item?.startDate && item?.endDate,
          );
          setAttentionRanges(validated);
        }
      }
    } catch {
      setAttentionRanges([]);
    }
  }, []);

  const persistNotes = React.useCallback((nextNotes: CalendarNoteMap) => {
    setNotes(nextNotes);
    localStorage.setItem(YEAR_NOTE_STORAGE_KEY, JSON.stringify(nextNotes));
  }, []);

  const persistAttentionRanges = React.useCallback((nextRanges: AttentionRangeItem[]) => {
    setAttentionRanges(nextRanges);
    localStorage.setItem(YEAR_ATTENTION_RANGE_STORAGE_KEY, JSON.stringify(nextRanges));
  }, []);

  const openNoteModal = React.useCallback((value: Dayjs) => {
    const key = value.format('YYYY-MM-DD');
    setSelectedDate(value);
    form.setFieldsValue({ note: notes[key] ?? '' });
    setOpen(true);
  }, [form, notes]);

  const handleSaveNote = async () => {
    const values = await form.validateFields();
    if (!selectedDate) {
      return;
    }

    const key = selectedDate.format('YYYY-MM-DD');
    const content = values.note?.trim() ?? '';
    const nextNotes = { ...notes };

    if (content) {
      nextNotes[key] = content;
    } else {
      delete nextNotes[key];
    }

    persistNotes(nextNotes);
    setOpen(false);
    message.success('Đã lưu ghi chú lịch');
  };

  const openCreateRangeModal = React.useCallback(() => {
    const now = dayjs().year(year);
    rangeForm.setFieldsValue({
      title: '',
      period: [now.startOf('month'), now.endOf('month')],
    });
    setOpenRangeModal(true);
  }, [rangeForm, year]);

  const handleSaveAttentionRange = async () => {
    const values = await rangeForm.validateFields();
    const [start, end] = values.period;

    const nextRange: AttentionRangeItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: values.title.trim(),
      startDate: start.startOf('day').format('YYYY-MM-DD'),
      endDate: end.endOf('day').format('YYYY-MM-DD'),
      color: ATTENTION_COLORS[attentionRanges.length % ATTENTION_COLORS.length],
    };

    persistAttentionRanges([...attentionRanges, nextRange]);
    setOpenRangeModal(false);
    message.success('Đã thêm khoảng thời gian cần chú ý');
  };

  const handleDeleteAttentionRange = React.useCallback((id: string) => {
    const next = attentionRanges.filter((item) => item.id !== id);
    persistAttentionRanges(next);
    message.success('Đã xóa khoảng thời gian');
  }, [attentionRanges, message, persistAttentionRanges]);

  const getMatchedAttentionRanges = React.useCallback((value: Dayjs) => {
    const target = value.startOf('day');
    return attentionRanges.filter((item) => {
      const start = dayjs(item.startDate).startOf('day');
      const end = dayjs(item.endDate).endOf('day');
      return (target.isAfter(start) || target.isSame(start)) && (target.isBefore(end) || target.isSame(end));
    });
  }, [attentionRanges]);

  const renderCell = React.useCallback((value: Dayjs, displayMonth: number) => {
    const note = notes[value.format('YYYY-MM-DD')];
    const hasNote = Boolean(note);
    const matchedRanges = getMatchedAttentionRanges(value);
    const hasAttentionRange = matchedRanges.length > 0;
    const primaryRange = matchedRanges[0];
    const hasBoth = hasNote && hasAttentionRange;
    const isCurrentMonth = value.year() === year && value.month() === displayMonth;

    if (!isCurrentMonth) {
      return <div style={{ minHeight: 84, opacity: 0.18, margin: '3px' }} />;
    }

    return (
      <div
        style={{
          minHeight: 84,
          padding: '8px 8px 10px',
          width: 'calc(100% - 6px)',
          margin: '3px auto',
          borderRadius: 14,
          background: hasBoth
            ? 'linear-gradient(180deg, #fff7ed 0%, #fff1f2 100%)'
            : hasAttentionRange
            ? 'linear-gradient(180deg, #fff1f2 0%, #fff7f7 100%)'
            : hasNote
            ? 'linear-gradient(180deg, #fff7e6 0%, #fffdf6 100%)'
            : 'linear-gradient(180deg, #ffffff 0%, #f8fbff 100%)',
          border: hasBoth
            ? '1px solid #f97316'
            : hasAttentionRange
            ? `1px solid ${primaryRange?.color ?? '#ef4444'}`
            : hasNote
            ? '1px solid #ffd591'
            : '1px solid #e6eef8',
          boxShadow: hasBoth
            ? '0 10px 18px rgba(249, 115, 22, 0.2)'
            : hasAttentionRange
            ? '0 10px 18px rgba(239, 68, 68, 0.16)'
            : hasNote
            ? '0 10px 18px rgba(250, 173, 20, 0.12)'
            : '0 8px 16px rgba(15, 37, 70, 0.06)',
          transition: 'all 0.2s ease',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            minHeight: 30,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            marginBottom: 4,
          }}
        >
          <div
            style={{
              minWidth: 28,
              height: 28,
              borderRadius: 999,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: hasBoth
                ? '#f97316'
                : hasAttentionRange
                ? (primaryRange?.color ?? '#ef4444')
                : hasNote
                ? '#faad14'
                : '#dbeafe',
              color: hasAttentionRange || hasNote ? '#fff' : '#1d4ed8',
              fontWeight: 700,
              fontSize: 13,
            }}
          >
            {value.date()}
          </div>
        </div>
        <div style={{ fontSize: 11, color: '#4b5563', lineHeight: 1.45, minHeight: 30, fontWeight: 500, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {getLunarLabel(value)}
        </div>
      </div>
    );
  }, [getMatchedAttentionRanges, notes, year]);

  return (
    <div>
      <div
        style={{
          marginBottom: 16,
          padding: '18px 20px',
          borderRadius: 20,
          background: 'linear-gradient(135deg, #0f2747 0%, #1d4f91 55%, #dbeafe 100%)',
        }}
      >
        <Title level={4} style={{ marginBottom: 4, color: '#fff' }}>Lịch năm</Title>
        <Text style={{ color: 'rgba(255,255,255,0.82)' }}>
          Xem ngày dương lịch, âm lịch đầy đủ, ghi chú theo ngày và đánh dấu các khoảng thời gian cần chú ý.
        </Text>
      </div>

      <Card
        style={{ marginBottom: 20, borderRadius: 18, borderColor: '#dbeafe', boxShadow: '0 12px 28px rgba(15, 37, 70, 0.08)' }}
      >
        <Space wrap>
          <Select
            value={year}
            style={{ width: 140 }}
            onChange={setYear}
            options={Array.from({ length: 7 }, (_, index) => {
              const optionYear = dayjs().year() - 3 + index;
              return { value: optionYear, label: `Năm ${optionYear}` };
            })}
          />
          <Button type="primary" onClick={openCreateRangeModal}>Thêm khoảng cần chú ý</Button>
          <Text type="secondary">Nhấn vào từng ngày để thêm hoặc chỉnh sửa ghi chú.</Text>
        </Space>

        <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <Space size={6}>
            <span style={{ width: 20, height: 10, borderRadius: 4, background: '#fff7e6', border: '1px solid #ffd591', display: 'inline-block' }} />
            <Text type="secondary">Nền vàng: Ngày có ghi chú</Text>
          </Space>
          <Space size={6}>
            <span style={{ width: 20, height: 10, borderRadius: 4, background: '#fff1f2', border: '1px solid #ef4444', display: 'inline-block' }} />
            <Text type="secondary">Nền đỏ nhạt: Ngày trong khoảng cần chú ý</Text>
          </Space>
          <Space size={6}>
            <span style={{ width: 20, height: 10, borderRadius: 4, background: '#fff7ed', border: '1px solid #f97316', display: 'inline-block' }} />
            <Text type="secondary">Nền cam hồng: Có cả ghi chú và khoảng cần chú ý</Text>
          </Space>
        </div>

        {attentionRanges.length > 0 ? (
          <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {attentionRanges
              .filter((item) => dayjs(item.startDate).year() === year || dayjs(item.endDate).year() === year)
              .map((item) => (
                <Tag
                  key={item.id}
                  color={item.color}
                  style={{ marginInlineEnd: 0, paddingInline: 10, lineHeight: '24px', borderRadius: 999 }}
                >
                  {`${item.title}: ${dayjs(item.startDate).format('DD/MM')} - ${dayjs(item.endDate).format('DD/MM')}`}
                  <Popconfirm
                    title="Xóa khoảng thời gian này?"
                    okText="Xóa"
                    cancelText="Hủy"
                    onConfirm={() => handleDeleteAttentionRange(item.id)}
                  >
                    <Button
                      type="link"
                      size="small"
                      style={{
                        // padding: '0 6px',
                        // height: 22,
                        marginLeft: 6,
                        color: '#ffffff',
                        fontWeight: 500,
                        // background: 'rgba(0,0,0,0.18)',
                        borderRadius: 999,
                      }}
                    >
                      Xóa
                    </Button>
                  </Popconfirm>
                </Tag>
              ))}
          </div>
        ) : null}
      </Card>

      <Row gutter={[16, 16]}>
        {monthItems.map((month) => {
          const monthDate = dayjs().year(year).month(month).date(1);
          return (
            <Col key={month} xs={24} md={12} xl={8}>
              <Card
                title={<span style={{ fontWeight: 700, color: '#0f2747' }}>{`Tháng ${month + 1}`}</span>}
                bodyStyle={{ padding: 10 }}
                style={{ borderRadius: 18, borderColor: '#dbeafe', boxShadow: '0 12px 24px rgba(15, 37, 70, 0.06)' }}
              >
                <Calendar
                  fullscreen={false}
                  value={monthDate}
                  validRange={[monthDate.startOf('month'), monthDate.endOf('month')]}
                  headerRender={() => <div style={{ height: 8 }} />}
                  fullCellRender={(date) => renderCell(date, month)}
                  onSelect={(date) => openNoteModal(date)}
                />
              </Card>
            </Col>
          );
        })}
      </Row>

      <Modal
        open={open}
        title={selectedDate ? `Ghi chú ngày ${selectedDate.format('DD/MM/YYYY')}` : 'Ghi chú ngày'}
        onCancel={() => setOpen(false)}
        onOk={handleSaveNote}
        okText="Lưu"
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="note" label="Nội dung ghi chú">
            <Input.TextArea rows={5} placeholder="Nhập ghi chú, lịch công tác, nhắc việc..." />
          </Form.Item>
          {selectedDate ? (
            <Text type="secondary">
              Âm lịch: {(() => {
                const lunar = getLunarInfo(selectedDate);
                if (!lunar) {
                  return 'Không có dữ liệu âm lịch';
                }
                return `${lunar.lDay}/${lunar.lMonth}${lunar.isLeap ? ' nhuận' : ''}`;
              })()}
            </Text>
          ) : null}
        </Form>
      </Modal>

      <Modal
        open={openRangeModal}
        title="Đánh dấu khoảng thời gian cần chú ý"
        onCancel={() => setOpenRangeModal(false)}
        onOk={handleSaveAttentionRange}
        okText="Lưu"
        cancelText="Hủy"
      >
        <Form form={rangeForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="title"
            label="Tiêu đề"
            rules={[
              { required: true, message: 'Vui lòng nhập tiêu đề' },
              { max: 60, message: 'Tiêu đề tối đa 60 ký tự' },
            ]}
          >
            <Input placeholder="Ví dụ: Cao điểm huấn luyện" />
          </Form.Item>

          <Form.Item
            name="period"
            label="Khoảng thời gian"
            rules={[{ required: true, message: 'Vui lòng chọn khoảng thời gian' }]}
          >
            <DatePicker.RangePicker
              style={{ width: '100%' }}
              format="DD/MM/YYYY"
              allowClear={false}
              disabledDate={(date) => date.year() !== year}
            />
          </Form.Item>
          <Text type="secondary">Khoảng thời gian được giới hạn trong năm đang xem.</Text>
        </Form>
      </Modal>
    </div>
  );
};

export default YearCalendarPage;