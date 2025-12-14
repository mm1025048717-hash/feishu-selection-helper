import React, { useEffect, useState } from 'react';
import { Card, Table, Button, Input, Switch, Modal, Form, message, Empty, Popconfirm } from 'antd';
import { 
  PlusOutlined, 
  DeleteOutlined, 
  EditOutlined,
  MenuOutlined,
  SaveOutlined
} from '@ant-design/icons';
import { motion } from 'framer-motion';
import { useStore, Field, DEFAULT_FIELDS } from '../store/useStore';
import { v4 as uuidv4 } from 'uuid';

const FieldManage: React.FC = () => {
  const { fields, loadFields, updateFields } = useStore();
  const [editModal, setEditModal] = useState<{ visible: boolean; field: Field | null; isNew: boolean }>({
    visible: false,
    field: null,
    isNew: false,
  });
  const [form] = Form.useForm();

  useEffect(() => {
    loadFields();
  }, []);

  const handleAdd = () => {
    setEditModal({
      visible: true,
      field: null,
      isNew: true,
    });
    form.resetFields();
  };

  const handleEdit = (field: Field) => {
    setEditModal({
      visible: true,
      field,
      isNew: false,
    });
    form.setFieldsValue(field);
  };

  const handleDelete = async (id: string) => {
    const newFields = fields.filter(f => f.id !== id);
    await updateFields(newFields);
    message.success('删除成功');
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      
      let newFields: Field[];
      
      if (editModal.isNew) {
        // 检查字段 key 是否重复
        if (fields.some(f => f.key === values.key)) {
          message.error('字段标识已存在，请使用其他标识');
          return;
        }
        
        newFields = [...fields, { ...values, id: uuidv4() }];
      } else {
        // 检查除当前字段外，key 是否重复
        if (fields.some(f => f.id !== editModal.field?.id && f.key === values.key)) {
          message.error('字段标识已存在，请使用其他标识');
          return;
        }
        
        newFields = fields.map(f => 
          f.id === editModal.field?.id ? { ...f, ...values } : f
        );
      }
      
      await updateFields(newFields);
      setEditModal({ visible: false, field: null, isNew: false });
      message.success(editModal.isNew ? '添加成功' : '修改成功');
    } catch (error) {
      // 表单验证失败
    }
  };

  const handleToggleRequired = async (id: string, required: boolean) => {
    const newFields = fields.map(f => 
      f.id === id ? { ...f, required } : f
    );
    await updateFields(newFields);
  };

  const handleMoveUp = async (index: number) => {
    if (index === 0) return;
    const newFields = [...fields];
    [newFields[index - 1], newFields[index]] = [newFields[index], newFields[index - 1]];
    await updateFields(newFields);
  };

  const handleMoveDown = async (index: number) => {
    if (index === fields.length - 1) return;
    const newFields = [...fields];
    [newFields[index], newFields[index + 1]] = [newFields[index + 1], newFields[index]];
    await updateFields(newFields);
  };

  const columns = [
    {
      title: '',
      width: 50,
      render: (_: any, __: any, index: number) => (
        <div className="flex flex-col gap-1">
          <Button
            type="text"
            size="small"
            disabled={index === 0}
            onClick={() => handleMoveUp(index)}
            className="text-gray-400 hover:text-blue-500"
          >
            ↑
          </Button>
          <Button
            type="text"
            size="small"
            disabled={index === fields.length - 1}
            onClick={() => handleMoveDown(index)}
            className="text-gray-400 hover:text-blue-500"
          >
            ↓
          </Button>
        </div>
      ),
    },
    {
      title: '字段名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string) => <span className="font-medium">{text}</span>,
    },
    {
      title: '字段标识',
      dataIndex: 'key',
      key: 'key',
      render: (text: string) => (
        <code className="bg-gray-100 px-2 py-0.5 rounded text-sm">{text}</code>
      ),
    },
    {
      title: '必填',
      dataIndex: 'required',
      key: 'required',
      width: 80,
      render: (required: boolean, record: Field) => (
        <Switch
          checked={required}
          onChange={(checked) => handleToggleRequired(record.id, checked)}
          size="small"
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_: any, record: Field) => (
        <div className="flex items-center gap-2">
          <Button
            type="text"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          />
          <Popconfirm
            title="确定删除此字段吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="text"
              size="small"
              danger
              icon={<DeleteOutlined />}
            />
          </Popconfirm>
        </div>
      ),
    },
  ];

  const handleResetToDefault = async () => {
    // 使用新的 ID 重置默认字段
    const newFields = DEFAULT_FIELDS.map(f => ({
      ...f,
      id: uuidv4(),
    }));
    await updateFields(newFields);
    message.success('已重置为默认字段');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">字段管理</h1>
          <p className="text-gray-500">自定义 AI 提取的字段，适配你的表格模板</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleResetToDefault}>
            重置为默认
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            添加字段
          </Button>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="card-hover">
          <Table
            columns={columns}
            dataSource={fields}
            rowKey="id"
            pagination={false}
            locale={{
              emptyText: (
                <Empty
                  description="暂无字段配置"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                >
                  <Button type="primary" onClick={handleResetToDefault}>
                    使用默认字段
                  </Button>
                </Empty>
              ),
            }}
          />
        </Card>
      </motion.div>

      {/* 字段说明 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <Card title="字段说明" className="card-hover">
          <div className="text-sm text-gray-600 space-y-2">
            <p>• <strong>字段名称</strong>：显示在界面上的名称，也是同步到飞书表格时的列名</p>
            <p>• <strong>字段标识</strong>：程序内部使用的唯一标识，建议使用英文</p>
            <p>• <strong>必填</strong>：标记为必填的字段，在同步前必须有值</p>
            <p>• 拖动上下箭头可以调整字段的显示顺序</p>
          </div>
        </Card>
      </motion.div>

      {/* 编辑弹窗 */}
      <Modal
        title={editModal.isNew ? '添加字段' : '编辑字段'}
        open={editModal.visible}
        onCancel={() => setEditModal({ visible: false, field: null, isNew: false })}
        onOk={handleSave}
        okText="保存"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ required: false }}
        >
          <Form.Item
            name="name"
            label="字段名称"
            rules={[{ required: true, message: '请输入字段名称' }]}
          >
            <Input placeholder="如：任务名称、需求提出人" />
          </Form.Item>

          <Form.Item
            name="key"
            label="字段标识"
            rules={[
              { required: true, message: '请输入字段标识' },
              { pattern: /^[a-zA-Z][a-zA-Z0-9_]*$/, message: '请使用英文字母开头，只能包含字母、数字和下划线' },
            ]}
            extra="建议使用英文，如 taskName、deadline"
          >
            <Input placeholder="如：taskName" disabled={!editModal.isNew} />
          </Form.Item>

          <Form.Item
            name="required"
            label="是否必填"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default FieldManage;

