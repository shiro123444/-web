# -*- coding: utf-8 -*-
"""
生成 03_典型案例 深度分析报告 (正式学术格式)
"""

from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
import os


def create_case_analysis():
    """生成典型案例深度分析报告"""
    doc = Document()

    # 设置页面
    sections = doc.sections
    for section in sections:
        section.page_width = Cm(21)
        section.page_height = Cm(29.7)
        section.left_margin = Cm(3.17)
        section.right_margin = Cm(3.17)
        section.top_margin = Cm(2.54)
        section.bottom_margin = Cm(2.54)

    # 标题
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run("高校院系基层党建数智化创新典型案例深度分析")
    run.font.size = Pt(22)
    run.font.bold = True
    run.font.name = "黑体"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "黑体")

    # 副标题
    subtitle = doc.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = subtitle.add_run("——基于标杆院系、样板支部实践的调查研究")
    run.font.size = Pt(12)
    run.font.name = "仿宋"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "仿宋")

    doc.add_paragraph()

    # 一、案例研究的背景与方法
    doc.add_heading("一、案例研究的背景与方法", level=1)

    p = doc.add_paragraph()
    p.add_run(
        "在教育部推动第五批党建示范创建和质量创优工作的背景下，高校基层党建的数智化转型已进入实质性推进阶段。本报告聚焦具有代表性的院系级党建数智化实践，通过案例分析揭示其创新手段、载体建设及实际成效。"
    )

    p = doc.add_paragraph()
    p.add_run("研究方法：").bold = True
    p.add_run(
        "本案例分析采用多案例比较研究法，选取党建双创工作中具有数智化特色的标杆院系和样板支部作为研究对象，资料来源包括各高校官网公开信息、人民网等权威媒体报道。"
    )

    # 二、典型案例分析
    doc.add_heading("二、典型案例深度剖析", level=1)

    doc.add_heading(
        '（一）上海工程技术大学电子电气工程学院党委："数据驾驶舱"模式', level=2
    )

    p = doc.add_paragraph()
    p.add_run("1. 基本情况").bold = True
    doc.add_paragraph("所在单位：上海工程技术大学", style="List Bullet")
    doc.add_paragraph("单位层级：二级学院党委", style="List Bullet")
    doc.add_paragraph("入选荣誉：全国党建工作标杆院系", style="List Bullet")
    doc.add_paragraph(
        "数据驾驶舱：党建数据可视化平台，实时展示党建工作各项指标", style="List Bullet"
    )

    p = doc.add_paragraph()
    p.add_run("2. 核心创新手段").bold = True

    table = doc.add_table(rows=4, cols=3)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    headers = ["创新维度", "具体做法", "技术支撑"]
    for i, header in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = header
        cell.paragraphs[0].runs[0].bold = True

    data = [
        (
            "数据整合",
            "打通党组织议事决策、党员发展、从严治党等数据壁垒",
            "大数据、物联网",
        ),
        ("流程嵌入", "将议事规则嵌入系统，实现前置审核自动化", "工作流引擎"),
        ("智能分析", "建立数据分析模型，评价党建与业务融合效果", "BI分析工具"),
    ]

    for row_idx, (dim, 做法, 技术) in enumerate(data, start=1):
        table.rows[row_idx].cells[0].text = dim
        table.rows[row_idx].cells[1].text = 做法
        table.rows[row_idx].cells[2].text = 技术

    p = doc.add_paragraph()
    p.add_run("3. 创新价值分析").bold = True
    doc.add_paragraph(
        '该模式的核心突破在于：将碎片化的党建数据进行系统性整合，构建了"用数据说话、用数据决策"的数智化党建新范式，为破解"党建与业务两张皮"提供了技术方案。',
        style="List Bullet",
    )

    doc.add_heading('（二）文华学院："星火云"党建云平台', level=2)

    p = doc.add_paragraph()
    p.add_run("1. 基本情况").bold = True
    doc.add_paragraph("所在单位：文华学院（华中科技大学文华学院）", style="List Bullet")
    doc.add_paragraph("单位层级：全校性党建平台", style="List Bullet")
    doc.add_paragraph("入选荣誉：省级党建创新案例奖项", style="List Bullet")

    p = doc.add_paragraph()
    p.add_run("2. 核心创新载体").bold = True
    doc.add_paragraph(
        "党建活动信息推送系统：实现活动信息的精准触达", style="List Bullet"
    )
    doc.add_paragraph("学习资料移动端分发平台：支持碎片化学习", style="List Bullet")
    doc.add_paragraph("数据统计分析模块：实时掌握党员学习动态", style="List Bullet")
    doc.add_paragraph(
        "AI智能辅助功能：探索舆情分析和党务文书自动生成", style="List Bullet"
    )

    p = doc.add_paragraph()
    p.add_run("3. 创新价值分析").bold = True
    doc.add_paragraph(
        '该平台将"键对键"与"面对面"相结合，既利用数字化手段提升党建工作效率，又保留传统党建工作的情感温度。其AI辅助功能代表了智慧党建的发展方向。',
        style="List Bullet",
    )

    doc.add_heading('（三）四川农业大学："云支部"创新实践', level=2)

    p = doc.add_paragraph()
    p.add_run("1. 基本情况").bold = True
    doc.add_paragraph("所在单位：四川农业大学", style="List Bullet")
    doc.add_paragraph("单位层级：样板支部层面", style="List Bullet")
    doc.add_paragraph(
        '实践主题："双带头人"教师党支部书记工作室云展播', style="List Bullet"
    )

    p = doc.add_paragraph()
    p.add_run("2. 核心创新载体").bold = True
    doc.add_paragraph(
        '"云支部"在线组织生活平台：突破时空限制，支撑流动党员参与', style="List Bullet"
    )
    doc.add_paragraph(
        "虚拟党支部：针对留学党员、实习党员等特殊群体构建", style="List Bullet"
    )
    doc.add_paragraph(
        "云端党建资源池：汇集党课视频、典型案例等学习资源", style="List Bullet"
    )

    p = doc.add_paragraph()
    p.add_run("3. 创新价值分析").bold = True
    doc.add_paragraph(
        '"云支部"模式有效解决了流动党员管理的老大难问题，通过技术手段实现了"党员走到哪里，组织就跟进到哪里"的工作理念。',
        style="List Bullet",
    )

    doc.add_heading("（四）其他典型实践概览", level=2)

    table = doc.add_table(rows=5, cols=3)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    headers = ["实践单位", "创新载体", "核心特征"]
    for i, header in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = header
        cell.paragraphs[0].runs[0].bold = True

    data = [
        ("北京高校群体", '"党员E先锋"平台', "党员报到、学习打卡功能"),
        ("深圳坪山区", '"红途引航员"AI智能体', "定制化党员培训路线"),
        ("吕梁学院", "数字化转型党建育人", "融入硕士学位授予单位建设"),
        ("致远互联", "AI-COP协同运营平台", "整合学习、虚拟支部、数据分析"),
    ]

    for row_idx, (单位, 载体, 特征) in enumerate(data, start=1):
        table.rows[row_idx].cells[0].text = 单位
        table.rows[row_idx].cells[1].text = 载体
        table.rows[row_idx].cells[2].text = 特征

    # 三、案例比较分析
    doc.add_heading("三、案例比较分析与模式提炼", level=1)

    doc.add_heading("（一）载体创新的类型学分析", level=2)

    p = doc.add_paragraph()
    p.add_run(
        "通过对上述案例的比较分析，可以将当前高校党建数智化载体划分为以下几种类型："
    )

    doc.add_paragraph(
        '数据驱动型：以"数据驾驶舱"为代表，侧重于党建数据的整合分析与决策支持',
        style="List Bullet",
    )
    doc.add_paragraph(
        '平台整合型：以"星火云"为代表，侧重于党建服务的综合平台化', style="List Bullet"
    )
    doc.add_paragraph(
        '组织延伸型：以"云支部"为代表，侧重于通过技术手段延展党组织覆盖',
        style="List Bullet",
    )
    doc.add_paragraph(
        "智能辅助型：以AI党建为代表，侧重于引入人工智能提升工作效率",
        style="List Bullet",
    )

    doc.add_heading("（二）成功要素分析", level=2)

    doc.add_paragraph("顶层设计到位：信息化部门与党委部门协同推进", style="List Bullet")
    doc.add_paragraph("需求导向明确：聚焦党建工作中的实际痛点", style="List Bullet")
    doc.add_paragraph("技术适切性强：选择成熟稳定的技术方案", style="List Bullet")
    doc.add_paragraph("安全底线明确：严格遵守信息安全相关规定", style="List Bullet")

    # 四、研究发现与讨论
    doc.add_heading("四、研究发现与讨论", level=1)

    doc.add_heading("（一）载体创新的规律性认识", level=2)
    p = doc.add_paragraph()
    p.add_run("技术应用必须服务于党建工作政治属性。").bold = True
    p.add_run(
        "无论采用何种数智化手段，其根本目的都是更好地实现党组织的政治功能和组织功能，而非为了技术而技术。"
    )

    p = doc.add_paragraph()
    p.add_run("载体创新要与组织建设同步推进。").bold = True
    p.add_run(
        '单纯的技术平台建设如果脱离组织建设，容易陷入"技术形式主义"。成功的案例都注重技术与组织的互动。'
    )

    doc.add_heading("（二）需要警惕的潜在风险", level=2)
    doc.add_paragraph(
        "数据安全风险：党建信息属于敏感信息，智能化同时必须筑牢安全防线",
        style="List Bullet",
    )
    doc.add_paragraph(
        '形式主义风险：避免"指尖上的形式主义"，防止线上活动取代线下实效',
        style="List Bullet",
    )
    doc.add_paragraph(
        "数字鸿沟风险：关注不善使用智能技术的老党员，确保全员覆盖", style="List Bullet"
    )

    # 五、结论与建议
    doc.add_heading("五、结论与建议", level=1)

    doc.add_paragraph(
        '高校院系基层党建数智化转型已进入快速发展期，涌现出"数据驾驶舱""云支部""星火云"等一批创新载体。这些实践表明，数智化技术能够有效提升党建工作的效率和质量，但必须坚持"技术为党建服务"而非"党建为技术服务"的原则。',
        style="List Bullet",
    )

    p = doc.add_paragraph()
    p.add_run("建议：").bold = True
    doc.add_paragraph(
        "鼓励各高校因地制宜，探索适合本校实际的数智化党建路径", style="List Bullet"
    )
    doc.add_paragraph("建立党建数智化载体的评估标准，引导健康发展", style="List Bullet")
    doc.add_paragraph("加强党建数智化经验交流，促进优秀案例的推广", style="List Bullet")
    doc.add_paragraph("重视信息安全建设，确保党建数据安全", style="List Bullet")

    # 保存
    output_dir = "/home/shiro/July/党/高校院系基层党建数智化研究/03_典型案例"
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, "典型案例深度分析报告.docx")
    doc.save(output_path)
    print(f"典型案例深度分析报告已生成：{output_path}")


if __name__ == "__main__":
    create_case_analysis()
