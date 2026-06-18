export const colors = {
  primary: "#39A75A",
  secondary: "#cc2929",
  background_gradient: "#F4FBF6",
  text: "#7A7A7A",
  white: "#FFFFFF",
  border: "#E0E0E0",
};

export const fonts = {
  quicksand: "Quicksand-Regular",
  quicksandBold: "Quicksand-Bold",
  quicksandSemiBold: "Quicksand-SemiBold",
  quicksandLight: "Quicksand-Light",
  quicksandMedium: "Quicksand-Medium",

  montserrat: "Montserrat-Regular",
  montserratBold: "Montserrat-Bold",
  montserratSemiBold: "Montserrat-SemiBold",
  montserratMedium: "Montserrat-Medium",
  montserratLight: "Montserrat-Light",
  montserratExtraBold: "Montserrat-ExtraBold",

  poppins: "Poppins-Regular",
  poppinsBold: "Poppins-Bold",
  poppinsSemiBold: "Poppins-SemiBold",
  poppinsMedium: "Poppins-Medium",
  poppinsLight: "Poppins-Light",
};

export const globalStyles = {
  safeArea: {
    flex: 1,
    backgroundColor: colors.background_gradient,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 24,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  header: {
    fontSize: 26,
    fontFamily: fonts.poppinsSemiBold,
    textAlign: "center",
    color: colors.primary,
    marginBottom: 18,
  },
  paragraph: {
    fontSize: 15.5,
    lineHeight: 25,
    textAlign: "justify",
    color: colors.text,
    fontFamily: fonts.quicksandMedium,
  },
};
