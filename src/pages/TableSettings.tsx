import React, { useEffect, useState } from 'react';
import { Card, Form, Input, Button, Alert, Divider, message, Tag, Select, Steps, Spin } from 'antd';
import { 
  CheckCircleOutlined, 
  InfoCircleOutlined,
  ApiOutlined,
  TableOutlined,
  SafetyOutlined
} from '@ant-design/icons';
import { motion } from 'framer-motion';
import { useStore } from '../store/useStore';
import { testFeishuConnection, getTableList, getTableFields } from '../services/feishuService';

const { Step } = Steps;
const { Option } = Select;

const TableSettings: React.FC = () => {
  const { feishuConfig, updateFeishuConfig, loadFeishuConfig } = useStore();
  const [form] = Form.useForm();
  const [testing, setTesting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [tables, setTables] = useState<Array<{ id: string; name: string }>>([]);
  const [tableFields, setTableFields] = useState<Array<{ name: string; type: string }>>([]);
  const [loadingTables, setLoadingTables] = useState(false);
  const [loadingFields, setLoadingFields] = useState(false);

  useEffect(() => {
    loadFeishuConfig();
  }, []);

  useEffect(() => {
    form.setFieldsValue(feishuConfig);
  }, [feishuConfig, form]);

  const handleTestConnection = async () => {
    const values = form.getFieldsValue();
    
    if (!values.appId || !values.appSecret) {
      message.warning('请先填写 App ID 和 App Secret');
      return;
    }

    setTesting(true);
    try {
      await testFeishuConnection(values);
      setConnected(true);
      message.success('连接成功！');
      
      // 保存配置
      await updateFeishuConfig(values);
      
      // 获取表格列表
      if (values.tableId) {
        await loadTables(values);
      }
    } catch (error: any) {
      setConnected(false);
      message.error(error.message || '连接失败');
    } finally {
      setTesting(false);
    }
  };

  const loadTables = async (config: any) => {
    setLoadingTables(true);
    try {
      const list = await getTableList(config);
      setTables(list);
    } catch (error) {
      console.error('获取表格列表失败:', error);
    } finally {
      setLoadingTables(false);
    }
  };

  const loadFields = async () => {
    const values = form.getFieldsValue();
    if (!values.tableId || !values.viewId) return;

    setLoadingFields(true);
    try {
      const fields = await getTableFields(values);
      setTableFields(fields);
    } catch (error: any) {
      message.error(error.message || '获取字段失败');
    } finally {
      setLoadingFields(false);
    }
  };

  const handleSave = async () => {
    const values = form.getFieldsValue();
    await updateFeishuConfig(values);
    message.success('配置已保存');
  };

  const handleTableIdChange = async (value: string) => {
    form.setFieldsValue({ tableId: value });
    await updateFeishuConfig({ tableId: value });
    
    // 重新获取表格列表
    const values = form.getFieldsValue();
    await loadTables(values);
  };

  const handleViewIdChange = async (value: string) => {
    form.setFieldsValue({ viewId: value });
    await updateFeishuConfig({ viewId: value });
    await loadFields();
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-2xl font-bold text-gray-800 mb-2">表格设置</h1>
        <p className="text-gray-500">配置飞书表格连接，实现数据自动同步</p>
      </motion.div>

      {/* 配置步骤说明 */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="card-hover mb-4">
          <Steps current={connected ? 2 : feishuConfig.appId ? 1 : 0} size="small">
            <Step title="创建应用" description="在飞书开放平台创建应用" />
            <Step title="配置凭证" description="填写 App ID 和 Secret" />
            <Step title="选择表格" description="选择目标多维表格" />
          </Steps>
        </Card>
      </motion.div>

      <Form
        form={form}
        layout="vertical"
        initialValues={feishuConfig}
      >
        {/* 飞书应用配置 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card 
            title={
              <div className="flex items-center gap-2">
                <ApiOutlined className="text-blue-500" />
                <span>飞书应用凭证</span>
                {connected && <Tag color="success" icon={<CheckCircleOutlined />}>已连接</Tag>}
              </div>
            }
            className="card-hover mb-4"
          >
            <Alert
              message="如何获取应用凭证？"
              description={
                <div className="text-sm">
                  <p>1. 登录 <a href="https://open.feishu.cn" target="_blank" rel="noopener noreferrer" className="text-blue-500">飞书开放平台</a></p>
                  <p>2. 创建企业自建应用，获取 App ID 和 App Secret</p>
                  <p>3. 在应用权限中添加「多维表格」相关权限</p>
                  <p>4. 发布应用并授权给目标表格</p>
                </div>
              }
              type="info"
              showIcon
              className="mb-4"
            />

            <Form.Item
              name="appId"
              label="App ID"
              rules={[{ required: true, message: '请输入 App ID' }]}
            >
              <Input placeholder="cli_xxxxx" />
            </Form.Item>

            <Form.Item
              name="appSecret"
              label="App Secret"
              rules={[{ required: true, message: '请输入 App Secret' }]}
            >
              <Input.Password placeholder="请输入 App Secret" />
            </Form.Item>

            <Button 
              type="primary" 
              onClick={handleTestConnection}
              loading={testing}
              icon={<CheckCircleOutlined />}
            >
              测试连接
            </Button>
          </Card>
        </motion.div>

        {/* 表格配置 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card 
            title={
              <div className="flex items-center gap-2">
                <TableOutlined className="text-green-500" />
                <span>目标表格</span>
              </div>
            }
            className="card-hover mb-4"
          >
            <Alert
              message="表格 ID 获取方式"
              description={
                <div className="text-sm">
                  <p>打开飞书多维表格，从 URL 中获取：</p>
                  <code className="bg-gray-100 px-2 py-1 rounded text-xs block mt-1">
                    https://xxx.feishu.cn/base/<strong>bascXXXXXX</strong>?table=tblXXXXXX
                  </code>
                  <p className="mt-1">其中 <strong>bascXXXXXX</strong> 即为表格 ID</p>
                </div>
              }
              type="info"
              showIcon
              className="mb-4"
            />

            <Form.Item
              name="tableId"
              label="多维表格 ID"
              extra="从飞书多维表格 URL 中获取"
            >
              <Input 
                placeholder="bascXXXXXXXX" 
                onChange={(e) => handleTableIdChange(e.target.value)}
              />
            </Form.Item>

            {tables.length > 0 && (
              <Form.Item
                name="viewId"
                label="数据表"
                extra="选择要同步数据的具体数据表"
              >
                <Select
                  placeholder="选择数据表"
                  loading={loadingTables}
                  onChange={handleViewIdChange}
                >
                  {tables.map(table => (
                    <Option key={table.id} value={table.id}>
                      {table.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            )}

            {/* 字段预览 */}
            {loadingFields ? (
              <div className="mt-4">
                <Divider />
                <Spin size="small" />
                <span className="ml-2 text-sm text-gray-500">加载字段中...</span>
              </div>
            ) : tableFields.length > 0 && (
              <div className="mt-4">
                <Divider />
                <p className="text-sm text-gray-500 mb-2">表格字段预览</p>
                <div className="flex flex-wrap gap-2">
                  {tableFields.map(field => (
                    <Tag key={field.name} color="blue">
                      {field.name}
                    </Tag>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </motion.div>

        {/* 同步设置 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card 
            title={
              <div className="flex items-center gap-2">
                <SafetyOutlined className="text-purple-500" />
                <span>同步设置</span>
              </div>
            }
            className="card-hover"
          >
            <div className="space-y-3 text-sm text-gray-600">
              <div className="flex items-start gap-2">
                <InfoCircleOutlined className="text-blue-500 mt-0.5" />
                <span>同步时会自动匹配字段名称，请确保表格中有对应的列</span>
              </div>
              <div className="flex items-start gap-2">
                <InfoCircleOutlined className="text-blue-500 mt-0.5" />
                <span>建议在表格中创建以下列：任务名称、需求提出人、截止时间、优先级、核心描述、来源、创建时间</span>
              </div>
              <div className="flex items-start gap-2">
                <InfoCircleOutlined className="text-blue-500 mt-0.5" />
                <span>如字段不匹配，可在「字段管理」中自定义字段名称</span>
              </div>
            </div>

            <Divider />

            <Button type="primary" onClick={handleSave} icon={<CheckCircleOutlined />}>
              保存配置
            </Button>
          </Card>
        </motion.div>
      </Form>
    </div>
  );
};

export default TableSettings;

