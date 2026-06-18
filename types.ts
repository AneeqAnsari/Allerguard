import { ImageSourcePropType } from 'react-native';

export interface User {
    name: string;
    email: string;
    avatar: string;
}

export interface CustomInputProps {
    ref?: any;
    placeholder?: string;
    value?: string;
    onChangeText?: (text: string) => void;
    label: string;
    secureTextEntry?: boolean;
    keyboardType?: "default" | "email-address" | "numeric" | "phone-pad";
    rightIcon?: React.ReactNode;
}

export interface CustomButtonProps {
    onPress?: () => void;
    disabled?: boolean;
    title?: string;
    style?: object;
    leftIcon?: React.ReactNode;
    textStyle?: object;
    isLoading?: boolean;
}
export interface SignUpParams {
    email: string;
    password: string;
    name: string;
}

export interface SignInParams {
    email: string;
    password: string;
}

export interface TabBarIconProps {
    focused: boolean;
    icon: React.ReactNode;
    title: string;
}
