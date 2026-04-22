import {
  Building2,
  LayoutDashboard,
  BookOpen,
  Files,
  Network,
} from 'lucide-react'
import { PartyAssistantMark } from '@/components/icons/party-assistant-mark'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: {
    name: '管理员',
    email: 'admin@party.local',
    avatar: '/avatars/shadcn.jpg',
  },
  teams: [
    {
      name: '党建工作台',
      logo: Building2,
      plan: '数智化研究',
    },
  ],
  navGroups: [
    {
      title: '工作台',
      items: [
        {
          title: '总览',
          url: '/',
          icon: LayoutDashboard,
        },
        {
          title: '材料库',
          url: '/materials',
          icon: BookOpen,
        },
        {
          title: '文档库',
          url: '/documents',
          icon: Files,
        },
        {
          title: '知识图谱',
          url: '/graph',
          icon: Network,
        },
        {
          title: '智能助手',
          url: '/assistant',
          icon: PartyAssistantMark,
        },
      ],
    },
  ],
}
