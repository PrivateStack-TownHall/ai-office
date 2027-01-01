import {OfficeProvider} from './context/OfficeContext.jsx'
import OfficeLayout from './layouts/OfficeLayout.jsx'
import TaskComposer from './features/tasks/TaskComposer.jsx'
import TaskDetailModal from './features/tasks/TaskDetailModal.jsx'
import TelegramDialog from './features/telegram/TelegramDialog.jsx'

export default function App() {
  return (
    <OfficeProvider>
      <OfficeLayout>
        <TelegramDialog />
        <TaskComposer />
        <TaskDetailModal />
      </OfficeLayout>
    </OfficeProvider>
  )
}
