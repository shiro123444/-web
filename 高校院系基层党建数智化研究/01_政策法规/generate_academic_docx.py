# -*- coding: utf-8 -*-
"""
生成 01_政策法规 深度分析报告 (正式学术格式)
"""

from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import os


def set_cell_border(cell, **kwargs):
    """设置单元格边框"""
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcBorders = OxmlElement("w:tcBorders")
    for edge in ["top", "left", "bottom", "right"]:
        edge_data = kwargs.get(edge)
        if edge_data:
            tag = "w:{}".format(edge)
            element = OxmlElement(tag)
            for key, val in edge_data.items():
                element.set(qn(key), val)
            tcBorders.append(element)
    tcPr.append(tcBorders)


def add_heading_with_number(doc, text, level):
    """添加带序号标题"""
    p = doc.add_paragraph()
    p.style = "Heading {}".format(level)
    run = p.add_run(text)
    return p


def create_policy_analysis():
    """生成政策法规深度分析报告"""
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
    run = title.add_run("高校院系基层党建数智化转型政策法规深度分析报告")
    run.font.size = Pt(22)
    run.font.bold = True
    run.font.name = "黑体"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "黑体")

    # 副标题
    subtitle = doc.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = subtitle.add_run("——基于2024-2026年国家层面政策文件的系统梳理与研究")
    run.font.size = Pt(12)
    run.font.name = "仿宋"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "仿宋")

    doc.add_paragraph()

    # 一、研究的政策背景与问题提出
    h1 = doc.add_heading("一、研究背景与问题提出", level=1)

    p = doc.add_paragraph()
    p.add_run(
        '在信息技术飞速发展的时代背景下，高校基层党建工作的数智化转型已成为新时代高校党建研究的重要课题。2024年以来，教育部先后出台《高校党建重点工作任务（2025—2027年）》《"人工智能+教育"行动计划》等重要文件，明确提出要推动党建工作数字化、智能化转型，这标志着我国高校党建工作进入了一个以数字化赋能为显著特征的新阶段。'
    )

    p = doc.add_paragraph()
    p.add_run(
        "本报告旨在系统梳理和分析2024—2026年间国家层面关于高校党建数智化转型的主要政策文件，剖析其核心要义、战略部署和实践要求，为高校院系基层党建工作的创新发展提供政策依据和理论参考。"
    )

    # 二、主要政策文件梳理
    doc.add_heading("二、主要政策文件系统梳理", level=1)

    doc.add_heading("（一）第四批全国党建工作示范创建和质量创优政策", level=2)

    p = doc.add_paragraph()
    p.add_run("1. 文件基本信息").bold = True
    doc.add_paragraph("发布机构：教育部办公厅", style="List Bullet")
    doc.add_paragraph(
        "文件名称：《教育部办公厅关于公布第四批全国党建工作示范高校、标杆院系、样板支部培育创建单位名单的通知》",
        style="List Bullet",
    )
    doc.add_paragraph("文号：教思政厅函〔2024〕7号", style="List Bullet")
    doc.add_paragraph("公布时间：2024年4月24日", style="List Bullet")
    doc.add_paragraph("建设周期：自通知发布日起至2026年3月", style="List Bullet")

    p = doc.add_paragraph()
    p.add_run("2. 主要内容").bold = True

    table = doc.add_table(rows=4, cols=3)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    headers = ["类别", "数量", "核心目标"]
    for i, header in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = header
        cell.paragraphs[0].runs[0].bold = True

    data = [
        (
            "全国党建工作示范高校",
            "10所",
            "发挥示范引领作用，带动全国高校党建工作质量提升",
        ),
        (
            "全国党建工作标杆院系",
            "100个",
            "聚焦院系基层党组织建设，打造可复制可推广的工作模式",
        ),
        ("全国党建工作样板支部", "1001个", "夯实支部基础，推动党支部标准化规范化建设"),
    ]

    for row_idx, (cat, num, goal) in enumerate(data, start=1):
        table.rows[row_idx].cells[0].text = cat
        table.rows[row_idx].cells[1].text = num
        table.rows[row_idx].cells[2].text = goal

    p = doc.add_paragraph()
    p.add_run("3. 政策要点分析").bold = True
    doc.add_paragraph(
        '明确将"创新工作方法""网络阵地建设"纳入验收指标体系，要求参建单位构建"可推广的新时代高校党支部工作法"，这为数智化手段在党建中的应用提供了政策支撑。',
        style="List Bullet",
    )
    doc.add_paragraph(
        '验收方式采用"数据抓取、无感采集"等信息化手段，体现了党建工作与数字化技术深度融合的导向。',
        style="List Bullet",
    )

    doc.add_heading("（二）第五批新时代高校党建示范创建和质量创优工作", level=2)

    p = doc.add_paragraph()
    p.add_run("1. 文件基本信息").bold = True
    doc.add_paragraph("发布机构：教育部办公厅", style="List Bullet")
    doc.add_paragraph("文号：教思政厅函〔2025〕18号", style="List Bullet")
    doc.add_paragraph("发布时间：2025年12月11日", style="List Bullet")
    doc.add_paragraph("建设周期：2026-2027年", style="List Bullet")

    p = doc.add_paragraph()
    p.add_run("2. 主要内容").bold = True
    doc.add_paragraph(
        "培育10所党建工作示范高校、100个标杆院系、1000个样板支部", style="List Bullet"
    )
    doc.add_paragraph("目标：推动党建示范引领，构建高质量党建体系", style="List Bullet")
    doc.add_paragraph("建设重点任务包括：", style="List Bullet")
    doc.add_paragraph(
        "聚焦《中国共产党普通高等学校基层组织工作条例》贯彻落实", style="List Bullet"
    )
    doc.add_paragraph('"双带头人"培育工程', style="List Bullet")
    doc.add_paragraph("一站式学生社区等重点任务", style="List Bullet")

    p = doc.add_paragraph()
    p.add_run("3. 政策创新点").bold = True
    doc.add_paragraph(
        '首次明确将"有较大影响力的宣传平台、网络阵地"作为重要建设成果形式',
        style="List Bullet",
    )
    doc.add_paragraph(
        '强调"可推广的新时代高校党支部工作法"，为数字化党建工作法提供了制度空间',
        style="List Bullet",
    )

    doc.add_heading('（三）《"人工智能+教育"行动计划》', level=2)

    p = doc.add_paragraph()
    p.add_run("1. 文件基本信息").bold = True
    doc.add_paragraph(
        "印发部门：教育部、国家发展改革委、工业和信息化部、科技部、国家数据局",
        style="List Bullet",
    )
    doc.add_paragraph("文号：教科信〔2026〕1号", style="List Bullet")
    doc.add_paragraph("印发时间：2026年4月2日", style="List Bullet")
    doc.add_paragraph(
        "政策依据：《教育强国建设规划纲要（2024—2035年）》", style="List Bullet"
    )

    p = doc.add_paragraph()
    p.add_run("2. 主要内容").bold = True

    doc.add_paragraph("（1）强化人工智能人才培养和全民素养提升", style="List Bullet")
    doc.add_paragraph("构建全学段和全社会通识教育体系", style="List Bullet")
    doc.add_paragraph(
        "实施教师数字素养提升工程，全员轮训与能力测评", style="List Bullet"
    )

    doc.add_paragraph("（2）推动人工智能与教育全面深度融合", style="List Bullet")
    doc.add_paragraph("赋能学生学习：研发智能学伴，促进个性学习", style="List Bullet")
    doc.add_paragraph(
        "赋能教师教学：智能教学系统覆盖备课、授课、作业全环节", style="List Bullet"
    )
    doc.add_paragraph(
        "赋能学校治理：建设教育智能大脑，支持精准管理", style="List Bullet"
    )
    doc.add_paragraph("赋能科学研究：搭建科学智能体和智能实验集群", style="List Bullet")

    doc.add_paragraph("（3）夯实基础环境建设", style="List Bullet")
    doc.add_paragraph("国家教育智算服务平台（教育智联网）", style="List Bullet")
    doc.add_paragraph("教育科研基础语料库", style="List Bullet")
    doc.add_paragraph("教育专用大模型", style="List Bullet")

    p = doc.add_paragraph()
    p.add_run("3. 对高校党建数智化的指导意义").bold = True
    doc.add_paragraph(
        '《行动计划》虽非专门针对党建工作，但其提出的"教育智能大脑""精准管理"等理念，为高校党建工作的智能化转型提供了技术路径和基础设施支撑。',
        style="List Bullet",
    )
    doc.add_paragraph(
        "教师数字素养提升工程与党务工作者能力建设形成政策衔接", style="List Bullet"
    )
    doc.add_paragraph(
        "数据安全、算法风险防控等要求也为党建信息安全提供了规范框架",
        style="List Bullet",
    )

    # 三、政策体系特征分析
    doc.add_heading("三、政策体系的内在逻辑与特征分析", level=1)

    doc.add_heading("（一）政策演进的阶段性特征", level=2)
    p = doc.add_paragraph()
    p.add_run(
        '从第四批到第五批党建双创政策的演进可以看出，政策关注点正从"基础建设"向"质量提升"转变，从"标准化规范化"向"创新性实效性"深化。数智化手段从隐性存在逐渐走向显性要求，反映出政策层面对技术赋能党建的认识不断深化。'
    )

    doc.add_heading("（二）政策体系的协同性特征", level=2)
    p = doc.add_paragraph()
    p.add_run(
        '高校党建数智化转型政策并非孤立存在，而是与"人工智能+教育"行动计划、教育数字化战略等形成政策协同。这种协同性体现在：目标层面的统一性（立德树人）、技术层面的共享性（教育大脑、数字基础设施）、人才层面的支撑性（教师数字素养）。'
    )

    doc.add_heading("（三）政策落实的实践张力", level=2)
    p = doc.add_paragraph()
    p.add_run("尽管政策导向明确，但高校党建数智化转型仍面临若干实践挑战：").bold = False
    doc.add_paragraph(
        '技术赋能的"度"的把握：如何在数字化便捷性与党建工作的政治性、组织性之间取得平衡？',
        style="List Bullet",
    )
    doc.add_paragraph(
        '数据安全的"线"的划定：党建信息涉及组织秘密，如何在智能化同时确保安全？',
        style="List Bullet",
    )
    doc.add_paragraph(
        '线上与线下党建的"融"的路径：虚拟空间与实体阵地如何有机融合而非简单叠加？',
        style="List Bullet",
    )

    # 四、研究结论与建议
    doc.add_heading("四、研究结论与对策建议", level=1)

    doc.add_heading("（一）核心研究结论", level=2)
    doc.add_paragraph(
        "政策顶层设计已趋完善，为高校党建数智化转型提供了明确的方向指引和制度保障。",
        style="List Bullet",
    )
    doc.add_paragraph(
        '"云支部""智慧党建平台""数据驾驶舱"等载体创新已在实践中涌现，体现了一线党建工作者的智慧。',
        style="List Bullet",
    )
    doc.add_paragraph(
        "人工智能、大数据等技术正在从多个维度赋能高校党建工作，但整体仍处于探索阶段。",
        style="List Bullet",
    )

    doc.add_heading("（二）深化政策落实的对策建议", level=2)
    doc.add_paragraph(
        "建议一：构建分类指导的政策体系，针对不同类型、不同基础的高校院系制定差异化指导方案。",
        style="List Bullet",
    )
    doc.add_paragraph(
        "建议二：建立党建数智化转型的标准规范，明确技术应用的安全底线和效能评估指标。",
        style="List Bullet",
    )
    doc.add_paragraph(
        "建议三：搭建党建数智化经验交流平台，促进优秀案例的横向复制和纵向推广。",
        style="List Bullet",
    )
    doc.add_paragraph(
        "建议四：加强党务工作者的数字素养培训，将其纳入干部培训体系。",
        style="List Bullet",
    )

    # 五、参考资料
    doc.add_heading("五、主要参考资料", level=1)
    doc.add_paragraph(
        "《教育部办公厅关于公布第四批全国党建工作示范高校、标杆院系、样板支部培育创建单位名单的通知》（教思政厅函〔2024〕7号）",
        style="List Bullet",
    )
    doc.add_paragraph(
        "《教育部办公厅关于开展第五批新时代高校党建示范创建和质量创优工作的通知》（教思政厅函〔2025〕18号）",
        style="List Bullet",
    )
    doc.add_paragraph(
        '《"人工智能+教育"行动计划》（教科信〔2026〕1号）', style="List Bullet"
    )
    doc.add_paragraph("《教育强国建设规划纲要（2024—2035年）》", style="List Bullet")
    doc.add_paragraph(
        "《关于加快推进教育数字化的意见》（2025年4月）", style="List Bullet"
    )

    # 保存
    output_dir = "/home/shiro/July/党/高校院系基层党建数智化研究/01_政策法规"
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, "政策法规深度分析报告.docx")
    doc.save(output_path)
    print(f"政策法规深度分析报告已生成：{output_path}")


if __name__ == "__main__":
    create_policy_analysis()
