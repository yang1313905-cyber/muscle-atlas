/**
 * Structured Data Sources & Disclaimer catalog (Single Source of Truth for Web & WeChat Mini Program).
 * Pure TypeScript — zero DOM/React/wx dependencies.
 */

export interface DataSourceItem {
  id: string;
  badge: string;
  title: string;
  coverage: string;
  detail: string;
  url?: string;
}

export interface DataSourcesInfo {
  moduleTitle: string;
  intro: string;
  sources: DataSourceItem[];
  disclaimerTitle: string;
  disclaimers: string[];
  updatedNote: string;
}

export const DATA_SOURCES_INFO: DataSourcesInfo = {
  moduleTitle: '数据来源与免责声明',
  intro: '「肌图志 · Muscle Atlas」所有解剖功能、训练动作与拉伸内容均来自公开教材附录、个人整理资料及标准运动解剖学交叉校对，特此透明标注各项来源：',
  sources: [
    {
      id: 'anatomy_appendix',
      badge: '解剖附录 PDF',
      title: '《推拿按摩的解剖学基础（第 6 版）》附录《全身关节活动的参与肌肉》',
      coverage: '16 大关节 · 75 项关节活动基础映射',
      detail: '来源于项目整理方提供的原书附录 PDF（p.409–413），经逐页人工校对修正扫描 OCR 错漏与原表印刷勘误，并结合 Donald A. Neumann《骨骼肌肉功能解剖学》对胸大肌全束水平内收、骨盆前/后倾及横向倾斜、肩袖外旋肌协同与髂肌间接联动做了标注补全。',
    },
    {
      id: 'stretching_collection',
      badge: '拉伸资料 PDF',
      title: '《拉伸合集》PDF 与全身科普补全',
      coverage: '31 个练后拉伸（16 项原合集 + 15 项科普补全）',
      detail: '其中 16 个动作（覆盖胸、背、肩、肱二、肱三、股四、腘绳肌、小腿）及初/中/高级组数时长取自整理方提供的《拉伸合集》PDF；其余 15 项按通用静态拉伸安全规范补全，确保全部 14 大部位与 37 块细分肌均有对应拉伸参考。',
    },
    {
      id: 'bilibili_methodology',
      badge: '视频科普参考',
      title: 'B 站「好人松松」《健身解剖完全手册》方法论与防错思路',
      coverage: '104 个力量动作架构 · 解剖反推动作逻辑',
      detail: '参考 B 站 UP 主「好人松松」公开的《健身解剖完全手册》思路（以关节活动反推训练动作，并针对 Complete Anatomy 3D 演示中肩屈易误亮整块三角肌的问题单独建立前/中/后束防错护栏）；各动作教学入口跳转/复制 B 站公开搜索词供延伸学习，本工具与创作者及 B 站无商业隶属关系。',
      url: 'https://space.bilibili.com/2078781964',
    },
    {
      id: 'original_visuals',
      badge: '原创视觉与数据',
      title: '原创人体解剖底图、纤维遮罩与动作库编撰',
      coverage: '真实肌理 + 简约图谱双视图 · 104 个胶囊动图',
      detail: '全部正背面肌理底图、像素级肌肉纤维遮罩、360×720 矢量选区及 104 个动作要点/主攻协同稳定评分/胶囊动图均由本项目独立原创绘制与编撰，不含任何第三方版权扫描原图。',
    },
  ],
  disclaimerTitle: '科普与安全免责声明',
  disclaimers: [
    '本工具（Web 网页版与微信小程序版）仅供人体肌群解剖认知与常见力量训练动作科普查询参考，不构成医疗诊断、疾病治疗、运动康复方案或个体化训练处方。',
    '动作刺激效率分与拉伸组数时长均为通用科普参考值，不代表对所有人的绝对适配；请结合自身关节活动度与训练经验循序渐进，大重量组务必使用安全保护设施。',
    '训练或拉伸过程中若出现关节刺痛、弹响伴痛、麻木、头晕或其他异常不适，请立即停止并咨询专业医师或注册物理治疗师。',
    '外部教学视频搜索入口指向第三方公开平台（B 站），相关视频内容准确性与版权均归原平台及创作者所有。',
  ],
  updatedNote: '知识库版本：14 大部位 · 37 块细分肌 · 104 个动作 · 75 项关节活动 · 31 个拉伸',
};
