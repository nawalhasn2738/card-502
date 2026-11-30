import { Redirect } from 'expo-router';
import DebugScreen from '../screens/DebugScreen';
export default function DebugRoute() {
  return __DEV__ ? <DebugScreen /> : <Redirect href="/" />;
}
