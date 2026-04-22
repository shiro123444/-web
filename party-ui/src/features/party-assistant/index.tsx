import { AgentRuntimeWorkspace } from '@/components/agent/agent-runtime-workspace'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'

export function PartyAssistant() {
  return (
    <>
      <Header fixed>
        <div className='flex flex-1 items-center justify-between gap-4'>
          <h1 className='text-lg font-semibold text-foreground'>智能助手</h1>
        </div>
      </Header>

      <Main className='flex flex-col'>
        <AgentRuntimeWorkspace source='assistant_page' />
      </Main>
    </>
  )
}
